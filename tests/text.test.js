import { describe, it, expect } from "vitest";
import { wrapText, fitText } from "../js/text.js";

// Fake measurer: every character is 10px wide at size 10, scaling linearly with size.
const measureAt = (size) => (str) => str.length * size;

describe("wrapText", () => {
  it("keeps short text on one line", () => {
    expect(wrapText("Hello world", 200, measureAt(10))).toEqual(["Hello world"]);
  });

  it("breaks between words when a line gets too wide", () => {
    expect(wrapText("aaa bbb ccc", 70, measureAt(10))).toEqual(["aaa bbb", "ccc"]);
  });

  it("splits a single word that is wider than the line", () => {
    expect(wrapText("abcdefghij", 40, measureAt(10))).toEqual(["abcd", "efgh", "ij"]);
  });

  it("collapses extra whitespace", () => {
    expect(wrapText("  a   b  ", 100, measureAt(10))).toEqual(["a b"]);
  });

  it("returns no lines for empty text", () => {
    expect(wrapText("", 100, measureAt(10))).toEqual([]);
  });
});

describe("fitText", () => {
  const options = { maxWidth: 100, maxLines: 2, maxSize: 20, minSize: 10, step: 2, measureAt };

  it("keeps the largest size when the text fits", () => {
    expect(fitText("hi", options)).toEqual({ size: 20, lines: ["hi"] });
  });

  it("shrinks the font until the text fits in maxLines", () => {
    // At 20px only 5 chars fit per line; at 10px, 10 chars fit.
    const result = fitText("aaaa bbbb cccc", options);
    expect(result.lines.length).toBeLessThanOrEqual(2);
    expect(result.size).toBeLessThan(20);
    expect(result.size).toBeGreaterThanOrEqual(10);
  });

  it("truncates with an ellipsis when even the smallest size is not enough", () => {
    const result = fitText("aaaa bbbb cccc dddd eeee ffff", options);
    expect(result.size).toBe(10);
    expect(result.lines).toHaveLength(2);
    expect(result.lines[1].endsWith("…")).toBe(true);
    for (const line of result.lines) expect(line.length * 10).toBeLessThanOrEqual(100);
  });
});
