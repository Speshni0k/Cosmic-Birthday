// Pure date helpers. Dates travel through the app as "YYYY-MM-DD" strings,
// which is what <input type="date"> and the APOD API both use.

export const FIRST_APOD_DATE = "1995-06-16";

const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Date math happens in UTC so daylight-saving shifts never move a day.
function toUtc(iso) {
  const [, y, m, d] = ISO_PATTERN.exec(iso);
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
}

function fromUtc(date) {
  return date.toISOString().slice(0, 10);
}

export function isValidIsoDate(value) {
  if (typeof value !== "string" || !ISO_PATTERN.test(value)) return false;
  // Round-tripping catches impossible dates like 2023-02-29.
  return fromUtc(toUtc(value)) === value;
}

/** The visitor's local calendar date as YYYY-MM-DD. */
export function toIsoDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(iso, days) {
  return fromUtc(new Date(toUtc(iso).getTime() + days * MS_PER_DAY));
}

export function daysBetween(fromIso, toIso) {
  return Math.round((toUtc(toIso) - toUtc(fromIso)) / MS_PER_DAY);
}

/**
 * Checks a requested date against the APOD archive range.
 * Returns the date to actually load and why it changed, if it did.
 */
export function checkDate(iso, todayIso) {
  if (!isValidIsoDate(iso)) return { date: null, problem: "invalid" };
  // ISO strings compare correctly as plain strings.
  if (iso < FIRST_APOD_DATE) return { date: FIRST_APOD_DATE, problem: "too-early" };
  if (iso > todayIso) return { date: todayIso, problem: "future" };
  return { date: iso, problem: null };
}

const longFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

/** "2001-06-03" -> "June 3, 2001" */
export function formatLongDate(iso) {
  return longFormat.format(toUtc(iso));
}

const weekdayFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });

/** "2001-06-03" -> "Sunday" */
export function weekdayName(iso) {
  return weekdayFormat.format(toUtc(iso));
}

/** A random date between start and end, both included. */
export function randomDate(startIso, endIso, random = Math.random) {
  const span = daysBetween(startIso, endIso) + 1;
  return addDays(startIso, Math.floor(random() * span));
}
