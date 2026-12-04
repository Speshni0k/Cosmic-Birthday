// Fetching, caching and cleaning up APOD entries.
//
// Why two sources: since October 2026 the official NASA API returns a NASA logo
// placeholder instead of the real picture for most dates (nasa/apod-api bug).
// When that happens we ask a free community mirror of the same APOD archive.
// Once NASA fixes its API, the mirror simply stops being used.

const NASA_ENDPOINT = "https://api.nasa.gov/planetary/apod";
const MIRROR_ENDPOINT = "https://apod.ellanan.com/api";
const CACHE_PREFIX = "apod:v1:";
// A hung request shows an error with "Try again" instead of an endless skeleton.
const REQUEST_TIMEOUT_MS = 12000;

// APOD moved from apod.nasa.gov to science.nasa.gov, and old image links now
// redirect to an HTML page. The files live here, grouped by publication month.
const ASSET_HOST = "https://assets.science.nasa.gov";
const APOD_ASSET_PATH = "/science/cds/apod/apod";
const OLD_IMAGE_PATTERN = /^https?:\/\/apod\.nasa\.gov\/apod\/image\/(?:.*\/)?([^/?#]+)$/;
const RESIZABLE = /\.(jpe?g|png)$/i;
const DISPLAY_WIDTH = 1600;
const monthName = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });

export class ApodError extends Error {
  /** code: "invalid-date" | "not-published" | "rate-limit" | "network" | "unavailable" | "unknown" */
  constructor(code, message = code) {
    super(message);
    this.name = "ApodError";
    this.code = code;
  }
}

export function buildNasaUrl(date, apiKey) {
  const params = new URLSearchParams({ api_key: apiKey, date, thumbs: "true" });
  return `${NASA_ENDPOINT}?${params}`;
}

export function buildMirrorUrl(date) {
  return `${MIRROR_ENDPOINT}?date=${date}`;
}

/** True for the broken "NASA Science" logo responses both sources return. */
export function isPlaceholder(raw) {
  if (!raw || !raw.title) return true;
  return /nasa-logo|^about:blank$/.test(raw.url ?? "") || /nasa-logo/.test(raw.hdurl ?? "");
}

/** Returns { display, full } URLs on NASA's new asset server, or null if the link is not an old APOD one. */
function migrateImageUrl(url, date) {
  const match = OLD_IMAGE_PATTERN.exec(url ?? "");
  if (!match) return null;
  const file = match[1];
  const folder = `${APOD_ASSET_PATH}/${date.slice(0, 4)}/${monthName.format(new Date(date)).toLowerCase()}/${file}`;
  const full = `${ASSET_HOST}/content/dam${folder}`;
  // NASA's resizer serves a lighter copy, but it only handles JPEG and PNG.
  const display = RESIZABLE.test(file) ? `${ASSET_HOST}/dynamicimage/assets${folder}?w=${DISPLAY_WIDTH}` : full;
  return { display, full };
}

function youtubeThumbnail(url) {
  const match = /youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/.exec(url ?? "");
  return match ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : null;
}

function buildCredit(raw) {
  const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();
  if (clean(raw.copyright)) return `© ${clean(raw.copyright)}`;
  if (clean(raw.credit)) return `Credit: ${clean(raw.credit)}`;
  return "Public domain, NASA";
}

/** The APOD page for a date. The old address redirects to the entry on science.nasa.gov. */
export function apodPageUrl(date) {
  return `https://apod.nasa.gov/apod/ap${date.slice(2, 4)}${date.slice(5, 7)}${date.slice(8, 10)}.html`;
}

/** Turns a raw API response into the shape the UI uses. */
export function normalizeApod(raw) {
  const date = raw.date;
  const base = {
    date,
    title: raw.title.trim(),
    explanation: (raw.explanation ?? "").trim(),
    credit: buildCredit(raw),
    pageUrl: apodPageUrl(date),
    imageSources: [],
    hdUrl: null,
    videoUrl: null,
    thumbnailUrl: null,
  };

  if (raw.media_type === "image") {
    // The HD file has survived the migration more often than the small one, so try it first.
    const links = [raw.hdurl, raw.url].filter(Boolean).map((url) => migrateImageUrl(url, date) ?? { display: url, full: url });
    return {
      ...base,
      mediaType: "image",
      imageSources: [...new Set(links.map((link) => link.display))],
      hdUrl: raw.hdurl ? links[0].full : null,
    };
  }

  if (raw.media_type === "video") {
    const thumbnailUrl = raw.thumbnail_url || youtubeThumbnail(raw.url);
    return {
      ...base,
      mediaType: "video",
      videoUrl: raw.url ?? null,
      thumbnailUrl,
      imageSources: thumbnailUrl ? [thumbnailUrl] : [],
    };
  }

  return { ...base, mediaType: "other" };
}

export function readCache(date, storage) {
  try {
    const json = storage?.getItem(CACHE_PREFIX + date);
    return json ? JSON.parse(json) : null;
  } catch {
    return null;
  }
}

export function writeCache(entry, storage) {
  try {
    storage?.setItem(CACHE_PREFIX + entry.date, JSON.stringify(entry));
  } catch {
    // Storage full or blocked (private mode). Caching is a nice-to-have, so ignore.
  }
}

async function getJson(url, fetchFn) {
  let response;
  try {
    response = await fetchFn(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch {
    throw new ApodError("network");
  }
  if (response.status === 400) throw new ApodError("invalid-date");
  if (response.status === 404) throw new ApodError("not-published");
  if (response.status === 429) throw new ApodError("rate-limit");
  if (!response.ok) throw new ApodError("unknown", `HTTP ${response.status}`);
  try {
    return await response.json();
  } catch {
    throw new ApodError("unknown", "Response was not JSON");
  }
}

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Loads one APOD entry: cache first, then NASA, then the mirror. */
export async function fetchApod(date, { apiKey, fetchFn = globalThis.fetch, storage = defaultStorage() }) {
  const cached = readCache(date, storage);
  if (cached) return cached;

  const save = (raw) => {
    const entry = normalizeApod(raw);
    writeCache(entry, storage);
    return entry;
  };

  // Both requests start at once: while NASA keeps answering with its placeholder,
  // waiting for it before asking the mirror would add a full round trip.
  // shortcut: this asks the mirror on every lookup; once NASA's API is fixed, make the mirror call lazy again.
  const settle = (promise) => promise.then((raw) => ({ raw }), (error) => ({ error }));
  const nasaRequest = settle(getJson(buildNasaUrl(date, apiKey), fetchFn));
  const mirrorRequest = settle(getJson(buildMirrorUrl(date), fetchFn));

  // NASA often takes 5–30 s just to send its placeholder, so a real picture from the mirror is used at once.
  const isReal = (result) => result.raw && !isPlaceholder(result.raw);
  const first = await Promise.race([
    nasaRequest.then((nasa) => ({ nasa })),
    mirrorRequest.then((mirror) => (isReal(mirror) ? { mirror } : new Promise(() => {}))),
  ]);
  if (first.mirror) return save(first.mirror.raw);

  const { nasa } = first;
  if (isReal(nasa)) return save(nasa.raw);
  // The mirror would not have these dates either, so NASA's answer wins.
  if (nasa.error?.code === "invalid-date" || nasa.error?.code === "not-published") throw nasa.error;

  const mirror = await mirrorRequest;
  if (mirror.error) throw nasa.error ?? mirror.error;
  if (isPlaceholder(mirror.raw)) throw new ApodError("unavailable");
  return save(mirror.raw);
}
