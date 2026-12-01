// Pure text layout helpers for the canvas card.
// They take a `measure(str) => width` function instead of a canvas context,
// so they can be unit tested without a browser.

/** Splits text into lines no wider than maxWidth. Very long words are broken. */
export function wrapText(text, maxWidth, measure) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    // A single word wider than the line gets split character by character.
    while (measure(line) > maxWidth && line.length > 1) {
      let cut = line.length - 1;
      while (cut > 1 && measure(line.slice(0, cut)) > maxWidth) cut--;
      lines.push(line.slice(0, cut));
      line = line.slice(cut);
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Finds the largest font size (from maxSize down to minSize) at which the text
 * fits in maxLines. If nothing fits, uses minSize and ends the last line with "…".
 * `measureAt(size)` returns a measure function for that font size.
 */
export function fitText(text, { maxWidth, maxLines, maxSize, minSize, step = 2, measureAt }) {
  for (let size = maxSize; size >= minSize; size -= step) {
    const lines = wrapText(text, maxWidth, measureAt(size));
    if (lines.length <= maxLines) return { size, lines };
  }

  const measure = measureAt(minSize);
  const lines = wrapText(text, maxWidth, measure).slice(0, maxLines);
  let last = lines[maxLines - 1];
  while (last.length > 0 && measure(`${last}…`) > maxWidth) last = last.slice(0, -1);
  lines[maxLines - 1] = `${last.trimEnd()}…`;
  return { size: minSize, lines };
}
