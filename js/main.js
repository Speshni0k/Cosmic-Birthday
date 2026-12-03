// App start: wires the form, URL parameter, result view and card panel together.
import {
  FIRST_APOD_DATE,
  addDays,
  checkDate,
  daysBetween,
  formatLongDate,
  randomDate,
  toIsoDate,
  weekdayName,
} from "./dates.js";
import { apodPageUrl, fetchApod } from "./api.js";
import { canvasToBlob, drawCard, loadCardFonts, loadCardImage } from "./card.js";
import { startStars } from "./stars.js";

const $ = (id) => document.getElementById(id);
const els = {
  form: $("date-form"),
  input: $("date-input"),
  submit: document.querySelector("#date-form [type=submit]"),
  random: $("random-button"),
  status: $("status"),
  result: $("result"),
  media: $("result-media"),
  date: $("result-date"),
  title: $("result-title"),
  credit: $("result-credit"),
  explanation: $("result-explanation"),
  fact: $("result-fact"),
  actions: document.querySelector(".result__actions"),
  source: $("result-source"),
  createCard: $("create-card"),
  cardPanel: $("card-panel"),
  cardHeading: $("card-heading"),
  canvas: $("card-canvas"),
  download: $("download-card"),
  share: $("share-card"),
};

let apiKey = "DEMO_KEY";
let currentEntry = null;
let cardImage = { date: null, image: null };
let cardFile = null;
// Each lookup gets a number, so a slow old response can't overwrite a newer one.
let lookupId = 0;

const today = () => toIsoDate();

/** config.js is never committed and may be missing locally; then we use the public DEMO_KEY. */
async function loadApiKey() {
  try {
    const config = await import("./config.js");
    return config.NASA_API_KEY || "DEMO_KEY";
  } catch {
    return "DEMO_KEY";
  }
}

// ---------- Small DOM helpers ----------

function button(label, onClick, variant = "ghost") {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `button button--${variant}`;
  el.textContent = label;
  el.addEventListener("click", onClick);
  return el;
}

function link(label, href) {
  const el = document.createElement("a");
  el.href = href;
  el.target = "_blank";
  el.rel = "noopener";
  el.textContent = label;
  return el;
}

/** `screenReaderOnly` announces without showing a box, so the layout doesn't jump when it goes away. */
function showStatus(message, { error = false, actions = [], screenReaderOnly = false } = {}) {
  const text = document.createElement("p");
  text.className = "status__message";
  text.textContent = message;
  els.status.className = `status${error ? " status--error" : ""}${screenReaderOnly ? " visually-hidden" : ""}`;
  els.status.replaceChildren(text, ...actions);
}

function clearStatus() {
  els.status.className = "status";
  els.status.replaceChildren();
}

function setBusy(busy) {
  els.submit.disabled = busy;
  els.random.disabled = busy;
  els.result.setAttribute("aria-busy", String(busy));
}

function updateUrl(date) {
  const url = new URL(window.location.href);
  url.searchParams.set("date", date);
  history.replaceState(null, "", url);
}

// ---------- Result view ----------

function showSkeleton() {
  const bar = (extra = "") => {
    const span = document.createElement("span");
    span.className = `skeleton ${extra}`;
    return span;
  };
  els.result.hidden = false;
  els.result.classList.add("is-loading");
  els.media.replaceChildren();
  els.date.replaceChildren(bar());
  els.title.replaceChildren(bar("skeleton--title"));
  els.credit.replaceChildren();
  els.explanation.replaceChildren(bar(), bar(), bar());
  els.fact.hidden = true;
  els.actions.hidden = true;
}

function placeholder(message, linkLabel, href) {
  const box = document.createElement("div");
  box.className = "result__placeholder";
  const text = document.createElement("p");
  text.textContent = message;
  box.append(text, link(linkLabel, href));
  return box;
}

/** An <img> that falls back to the next source when one fails, then to a placeholder. */
function imageWithFallback(sources, alt, onAllFailed) {
  const img = document.createElement("img");
  let index = 0;
  img.alt = alt;
  img.decoding = "async";
  img.fetchPriority = "high";
  // NASA's resizer takes ?w=, so phones can get a smaller copy than desktops.
  const setSource = (src) => {
    const resizable = /\?w=\d+$/.test(src);
    img.srcset = resizable ? [800, 1200, 1600].map((w) => `${src.replace(/\d+$/, w)} ${w}w`).join(", ") : "";
    img.sizes = resizable ? "(min-width: 900px) 55vw, 100vw" : "";
    img.src = src;
  };
  img.addEventListener("error", () => {
    index += 1;
    if (index < sources.length) setSource(sources[index]);
    else onAllFailed();
  });
  setSource(sources[0]);
  return img;
}

function renderMedia(entry) {
  const broken = () =>
    els.media.replaceChildren(placeholder("This picture couldn't be loaded here.", "See it on APOD", entry.pageUrl));

  if (entry.mediaType === "image" && entry.imageSources.length) {
    const wrapper = link("", entry.hdUrl ?? entry.imageSources[0]);
    wrapper.setAttribute("aria-label", `Open the full-size image: ${entry.title}`);
    wrapper.append(imageWithFallback(entry.imageSources, entry.title, broken));
    els.media.replaceChildren(wrapper);
  } else if (entry.mediaType === "video" && entry.thumbnailUrl) {
    const wrapper = link("", entry.pageUrl);
    wrapper.setAttribute("aria-label", `Watch the video on APOD: ${entry.title}`);
    const badge = document.createElement("span");
    badge.className = "result__play";
    badge.textContent = "▶ Watch on APOD";
    wrapper.append(imageWithFallback([entry.thumbnailUrl], `Video preview: ${entry.title}`, broken), badge);
    els.media.replaceChildren(wrapper);
  } else if (entry.mediaType === "video") {
    els.media.replaceChildren(placeholder("This day's APOD is a video.", "Watch on APOD", entry.pageUrl));
  } else {
    els.media.replaceChildren(
      placeholder("This day's APOD is in a format we can't show here.", "Open on APOD", entry.pageUrl),
    );
  }
}

function funFact(date) {
  const days = daysBetween(date, today());
  if (days <= 0) return `That's today, a ${weekdayName(date)}.`;
  return `It was a ${weekdayName(date)}: ${days.toLocaleString("en-US")} days ago.`;
}

function renderEntry(entry) {
  currentEntry = entry;
  els.result.classList.remove("is-loading");
  renderMedia(entry);
  els.date.textContent = formatLongDate(entry.date);
  els.title.textContent = entry.title;
  els.credit.textContent = entry.credit;
  els.explanation.textContent = entry.explanation;
  els.fact.textContent = funFact(entry.date);
  els.fact.hidden = false;
  els.source.href = entry.pageUrl;
  els.actions.hidden = false;
}

// ---------- Loading a date ----------

function showError(error, date) {
  if (!error?.code) console.error(error);
  const code = error?.code ?? "unknown";
  const retry = button("Try again", () => loadDate(date));
  const tryRandom = button("Try a random day", showRandomDay);

  // APOD follows US Eastern time, so "today" may not exist yet for visitors further east.
  if ((code === "not-published" || code === "invalid-date") && date === today()) {
    showStatus("NASA hasn't published today's picture yet. APOD days follow US Eastern time.", {
      actions: [button("Show yesterday", () => showDate(addDays(date, -1)), "primary")],
    });
    return;
  }

  const messages = {
    "invalid-date": ["NASA doesn't have an entry for this date.", [tryRandom]],
    "not-published": ["NASA has no picture for this date.", [tryRandom]],
    "rate-limit": ["Too many lookups in a short time. NASA limits how often we can ask, so please try again in a few minutes.", [retry]],
    network: ["Couldn't reach NASA. Check your connection and try again.", [retry]],
    unavailable: [
      "NASA's archive isn't returning a picture for this day right now.",
      [link("See it on NASA's site", apodPageUrl(date)), tryRandom],
    ],
  };
  const [message, actions] = messages[code] ?? ["Something went wrong while loading this day.", [retry]];
  showStatus(message, { error: true, actions });
}

async function loadDate(date, notice = null) {
  const id = ++lookupId;
  els.cardPanel.hidden = true;
  showSkeleton();
  // The skeleton is the visible loading state; the text is for screen readers.
  if (notice) showStatus(notice);
  else showStatus(`Looking up ${formatLongDate(date)}…`, { screenReaderOnly: true });
  setBusy(true);

  try {
    const entry = await fetchApod(date, { apiKey });
    if (id !== lookupId) return;
    renderEntry(entry);
    if (notice) showStatus(notice);
    else clearStatus();
  } catch (error) {
    if (id !== lookupId) return;
    els.result.hidden = true;
    showError(error, date);
  } finally {
    if (id === lookupId) setBusy(false);
  }
}

function showDate(requested) {
  const { date, problem } = checkDate(requested, today());
  if (problem === "invalid") {
    showStatus("Please pick a valid date.", { error: true });
    els.input.focus();
    return;
  }
  els.input.value = date;
  updateUrl(date);
  const notices = {
    "too-early": "The universe was still loading. APOD started on June 16, 1995, so here is the very first picture.",
    future: "That day hasn't happened yet, so here is today instead.",
  };
  loadDate(date, notices[problem] ?? null);
}

function showRandomDay() {
  showDate(randomDate(FIRST_APOD_DATE, addDays(today(), -1)));
}

// ---------- Card ----------

function selectedFormat() {
  return els.cardPanel.querySelector("input[name=card-format]:checked").value;
}

async function renderCard() {
  const entry = currentEntry;
  els.download.disabled = true;
  els.share.hidden = true;

  await loadCardFonts();
  if (cardImage.date !== entry.date) {
    cardImage = { date: entry.date, image: await loadCardImage(entry.imageSources) };
  }
  if (entry !== currentEntry) return; // the visitor picked another date meanwhile

  const format = selectedFormat();
  drawCard(els.canvas, { entry, image: cardImage.image, format });
  // Soft fade when switching Square/Story; the CSS reduced-motion rule doesn't cover JS animations.
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) els.canvas.animate([{ opacity: 0.3 }, { opacity: 1 }], 300);
  let blob;
  try {
    blob = await canvasToBlob(els.canvas);
  } catch {
    // The photo blocked export (no CORS). Draw the starfield version instead.
    drawCard(els.canvas, { entry, image: null, format });
    blob = await canvasToBlob(els.canvas);
  }

  cardFile = new File([blob], `cosmic-birthday-${entry.date}-${format}.png`, { type: "image/png" });
  els.canvas.setAttribute("aria-label", `Birthday card for ${formatLongDate(entry.date)}: ${entry.title}`);
  els.download.disabled = false;
  els.share.hidden = !navigator.canShare?.({ files: [cardFile] });
}

async function openCardPanel() {
  els.cardPanel.hidden = false;
  els.cardHeading.focus();
  els.cardPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  await renderCard();
}

function downloadCard() {
  const url = URL.createObjectURL(cardFile);
  const a = document.createElement("a");
  a.href = url;
  a.download = cardFile.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function shareCard() {
  try {
    await navigator.share({
      files: [cardFile],
      title: "My cosmic birthday",
      text: `${currentEntry.title}: the NASA picture of the day from ${formatLongDate(currentEntry.date)}`,
    });
  } catch (error) {
    if (error.name !== "AbortError") showStatus("Sharing didn't work. You can download the card instead.", { error: true });
  }
}

// ---------- Start ----------

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!els.input.value) {
    showStatus("Please choose a date first.", { error: true });
    els.input.focus();
    return;
  }
  showDate(els.input.value);
});
els.random.addEventListener("click", showRandomDay);
els.createCard.addEventListener("click", openCardPanel);
els.cardPanel.addEventListener("change", renderCard);
els.download.addEventListener("click", downloadCard);
els.share.addEventListener("click", shareCard);

startStars(document.querySelector(".sky"));
els.input.max = today();
apiKey = await loadApiKey();

const dateParam = new URLSearchParams(window.location.search).get("date");
if (dateParam) showDate(dateParam);
