import { describe, it, expect, vi } from "vitest";
import {
  ApodError,
  buildNasaUrl,
  buildMirrorUrl,
  isPlaceholder,
  normalizeApod,
  readCache,
  writeCache,
  fetchApod,
} from "../js/api.js";

// Minimal in-memory stand-in for localStorage.
function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

const PLACEHOLDER = {
  date: "2001-06-03",
  title: "NASA Science",
  media_type: "image",
  url: "https://science.nasa.gov/wp-content/themes/nasa-child/assets/images/nasa-logo@2x.png",
};

const OLD_STYLE_IMAGE = {
  date: "2024-07-04",
  title: "A Beautiful Trifid",
  explanation: "The beautiful Trifid Nebula...",
  media_type: "image",
  url: "https://apod.nasa.gov/apod/image/2407/TrifidrecortesRGB1024.jpg",
  hdurl: "https://apod.nasa.gov/apod/image/2407/TrifidrecortesRGB.jpg",
  copyright: "\nJesús Carmona\n",
};

describe("URL building", () => {
  it("builds the NASA URL with key, date and thumbs", () => {
    const url = new URL(buildNasaUrl("2001-06-03", "abc"));
    expect(url.origin + url.pathname).toBe("https://api.nasa.gov/planetary/apod");
    expect(url.searchParams.get("api_key")).toBe("abc");
    expect(url.searchParams.get("date")).toBe("2001-06-03");
    expect(url.searchParams.get("thumbs")).toBe("true");
  });

  it("builds the mirror URL", () => {
    expect(buildMirrorUrl("2001-06-03")).toBe("https://apod.ellanan.com/api?date=2001-06-03");
  });
});

describe("isPlaceholder", () => {
  it("detects the NASA logo response", () => {
    expect(isPlaceholder(PLACEHOLDER)).toBe(true);
  });

  it("detects the mirror's broken video response", () => {
    expect(isPlaceholder({ title: "NASA Science", media_type: "video", url: "about:blank" })).toBe(true);
  });

  it("accepts a real entry", () => {
    expect(isPlaceholder(OLD_STYLE_IMAGE)).toBe(false);
  });
});

describe("normalizeApod", () => {
  it("moves old apod.nasa.gov image links to NASA's new asset server", () => {
    const entry = normalizeApod(OLD_STYLE_IMAGE);
    const base = "https://assets.science.nasa.gov";
    expect(entry.mediaType).toBe("image");
    expect(entry.imageSources).toEqual([
      `${base}/dynamicimage/assets/science/cds/apod/apod/2024/july/TrifidrecortesRGB.jpg?w=1600`,
      `${base}/dynamicimage/assets/science/cds/apod/apod/2024/july/TrifidrecortesRGB1024.jpg?w=1600`,
    ]);
    expect(entry.hdUrl).toBe(`${base}/content/dam/science/cds/apod/apod/2024/july/TrifidrecortesRGB.jpg`);
  });

  it("does not resize GIFs because NASA's resizer cannot", () => {
    const entry = normalizeApod({
      date: "1995-06-16",
      title: "Neutron Star Earth",
      media_type: "image",
      url: "https://apod.nasa.gov/apod/image/e_lens.gif",
    });
    expect(entry.imageSources).toEqual([
      "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/1995/june/e_lens.gif",
    ]);
  });

  it("keeps links that are already on a working host", () => {
    const entry = normalizeApod({ ...OLD_STYLE_IMAGE, url: "https://example.org/a.jpg", hdurl: undefined });
    expect(entry.imageSources).toEqual(["https://example.org/a.jpg"]);
    expect(entry.hdUrl).toBe(null);
  });

  it("cleans up the copyright line", () => {
    expect(normalizeApod(OLD_STYLE_IMAGE).credit).toBe("© Jesús Carmona");
  });

  it("uses the mirror's credit field when there is no copyright", () => {
    expect(normalizeApod({ ...OLD_STYLE_IMAGE, copyright: undefined, credit: "NASA, JPL" }).credit).toBe(
      "Credit: NASA, JPL",
    );
  });

  it("falls back to public domain when no credit is given", () => {
    expect(normalizeApod({ ...OLD_STYLE_IMAGE, copyright: undefined }).credit).toBe("Public domain, NASA");
  });

  it("builds a YouTube thumbnail for video days without one", () => {
    const entry = normalizeApod({
      date: "2021-02-15",
      title: "Landing on Mars",
      media_type: "video",
      url: "https://www.youtube.com/embed/Ki_Af_o9Q9s?rel=0",
    });
    expect(entry.mediaType).toBe("video");
    expect(entry.thumbnailUrl).toBe("https://img.youtube.com/vi/Ki_Af_o9Q9s/hqdefault.jpg");
    expect(entry.imageSources).toEqual([entry.thumbnailUrl]);
  });

  it("prefers the API's own thumbnail_url", () => {
    const entry = normalizeApod({
      date: "2021-02-15",
      title: "Video",
      media_type: "video",
      url: "https://vimeo.com/123",
      thumbnail_url: "https://example.org/thumb.jpg",
    });
    expect(entry.thumbnailUrl).toBe("https://example.org/thumb.jpg");
  });

  it("marks unknown media types as other with no image", () => {
    const entry = normalizeApod({ date: "2010-01-01", title: "Interactive", media_type: "other" });
    expect(entry.mediaType).toBe("other");
    expect(entry.imageSources).toEqual([]);
  });

  it("links to the APOD page for that day", () => {
    expect(normalizeApod(OLD_STYLE_IMAGE).pageUrl).toBe("https://apod.nasa.gov/apod/ap240704.html");
  });
});

describe("cache", () => {
  it("round-trips an entry by date", () => {
    const storage = memoryStorage();
    const entry = normalizeApod(OLD_STYLE_IMAGE);
    writeCache(entry, storage);
    expect(readCache("2024-07-04", storage)).toEqual(entry);
  });

  it("returns null for a miss or broken JSON", () => {
    const storage = memoryStorage();
    expect(readCache("2024-07-04", storage)).toBe(null);
    storage.setItem("apod:v1:2024-07-04", "{oops");
    expect(readCache("2024-07-04", storage)).toBe(null);
  });

  it("does not throw when storage is full or blocked", () => {
    const storage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(() => writeCache(normalizeApod(OLD_STYLE_IMAGE), storage)).not.toThrow();
    expect(readCache("2024-07-04", storage)).toBe(null);
  });
});

describe("fetchApod", () => {
  const options = (fetchFn, storage = memoryStorage()) => ({ apiKey: "KEY", fetchFn, storage });

  it("returns the NASA entry when it is real and caches it", async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse(OLD_STYLE_IMAGE));
    const storage = memoryStorage();
    const entry = await fetchApod("2024-07-04", options(fetchFn, storage));
    expect(entry.title).toBe("A Beautiful Trifid");
    const callsBefore = fetchFn.mock.calls.length;

    await fetchApod("2024-07-04", options(fetchFn, storage));
    expect(fetchFn).toHaveBeenCalledTimes(callsBefore);
  });

  it("falls back to the mirror when NASA returns its logo placeholder", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(PLACEHOLDER))
      .mockResolvedValueOnce(jsonResponse(OLD_STYLE_IMAGE));
    const entry = await fetchApod("2024-07-04", options(fetchFn));
    expect(entry.title).toBe("A Beautiful Trifid");
    expect(fetchFn.mock.calls[1][0]).toContain("apod.ellanan.com");
  });

  it("falls back to the mirror when NASA is rate limited", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 429))
      .mockResolvedValueOnce(jsonResponse(OLD_STYLE_IMAGE));
    expect((await fetchApod("2024-07-04", options(fetchFn))).title).toBe("A Beautiful Trifid");
  });

  it("reports the NASA error when the mirror also fails", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 429))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(fetchApod("2024-07-04", options(fetchFn))).rejects.toMatchObject({ code: "rate-limit" });
  });

  it("says unavailable when both sources return placeholders", async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse(PLACEHOLDER));
    await expect(fetchApod("2024-07-04", options(fetchFn))).rejects.toMatchObject({ code: "unavailable" });
  });

  it("trusts NASA over the mirror for dates NASA rejects", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ msg: "Date must be between..." }, 400))
      .mockResolvedValueOnce(jsonResponse(OLD_STYLE_IMAGE));
    await expect(fetchApod("2030-01-01", options(fetchFn))).rejects.toMatchObject({ code: "invalid-date" });
  });

  it("asks NASA and the mirror at the same time", async () => {
    let resolveNasa;
    const fetchFn = vi
      .fn()
      .mockReturnValueOnce(new Promise((resolve) => (resolveNasa = resolve)))
      .mockResolvedValueOnce(jsonResponse(OLD_STYLE_IMAGE));
    const pending = fetchApod("2024-07-04", options(fetchFn));
    expect(fetchFn).toHaveBeenCalledTimes(2);
    resolveNasa(jsonResponse(PLACEHOLDER));
    expect((await pending).title).toBe("A Beautiful Trifid");
  });

  it("uses a real mirror answer without waiting for a slow NASA", async () => {
    const fetchFn = vi
      .fn()
      .mockReturnValueOnce(new Promise(() => {}))
      .mockResolvedValueOnce(jsonResponse(OLD_STYLE_IMAGE));
    expect((await fetchApod("2024-07-04", options(fetchFn))).title).toBe("A Beautiful Trifid");
  });

  it("maps a 404 to not-published", async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse({}, 404));
    await expect(fetchApod("2026-12-01", options(fetchFn))).rejects.toMatchObject({ code: "not-published" });
  });

  it("maps a failed fetch on both sources to a network error", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const error = await fetchApod("2024-07-04", options(fetchFn)).catch((e) => e);
    expect(error).toBeInstanceOf(ApodError);
    expect(error.code).toBe("network");
  });
});
