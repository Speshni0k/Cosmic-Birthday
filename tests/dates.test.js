import { describe, it, expect } from "vitest";
import {
  FIRST_APOD_DATE,
  isValidIsoDate,
  toIsoDate,
  addDays,
  daysBetween,
  checkDate,
  formatLongDate,
  randomDate,
  weekdayName,
} from "../js/dates.js";

describe("isValidIsoDate", () => {
  it("accepts real calendar dates", () => {
    expect(isValidIsoDate("2001-06-03")).toBe(true);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
  });

  it("rejects malformed or impossible dates", () => {
    expect(isValidIsoDate("2023-02-29")).toBe(false);
    expect(isValidIsoDate("2001-13-01")).toBe(false);
    expect(isValidIsoDate("2001-6-3")).toBe(false);
    expect(isValidIsoDate("")).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });
});

describe("toIsoDate", () => {
  it("uses the local calendar date, not UTC", () => {
    expect(toIsoDate(new Date(2001, 5, 3, 23, 59))).toBe("2001-06-03");
  });
});

describe("addDays and daysBetween", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2000-12-31", 1)).toBe("2001-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
  });

  it("counts whole days between two dates", () => {
    expect(daysBetween("2001-06-03", "2001-06-10")).toBe(7);
    expect(daysBetween("2001-06-10", "2001-06-03")).toBe(-7);
  });
});

describe("checkDate", () => {
  const today = "2026-12-01";

  it("passes a normal date through", () => {
    expect(checkDate("2001-06-03", today)).toEqual({ date: "2001-06-03", problem: null });
  });

  it("moves dates before the first APOD to the first entry", () => {
    expect(checkDate("1990-01-01", today)).toEqual({ date: FIRST_APOD_DATE, problem: "too-early" });
  });

  it("keeps the first APOD date itself", () => {
    expect(checkDate(FIRST_APOD_DATE, today).problem).toBe(null);
  });

  it("moves future dates to today", () => {
    expect(checkDate("2030-01-01", today)).toEqual({ date: today, problem: "future" });
  });

  it("flags garbage input", () => {
    expect(checkDate("hello", today)).toEqual({ date: null, problem: "invalid" });
  });
});

describe("formatLongDate", () => {
  it("formats like June 3, 2001", () => {
    expect(formatLongDate("2001-06-03")).toBe("June 3, 2001");
  });
});

describe("weekdayName", () => {
  it("names the day of the week", () => {
    expect(weekdayName("2001-06-03")).toBe("Sunday");
  });
});

describe("randomDate", () => {
  it("returns the start and end for the extreme random values", () => {
    expect(randomDate("2000-01-01", "2000-01-10", () => 0)).toBe("2000-01-01");
    expect(randomDate("2000-01-01", "2000-01-10", () => 0.9999)).toBe("2000-01-10");
  });
});
