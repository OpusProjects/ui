import { expect, test } from "@playwright/test";
import {
  countOf,
  formatAge,
  formatBytes,
  formatCount,
  formatEvery,
  formatSchedule,
  formatSpan,
} from "../../packages/ui/src/lib/format";

test("a count groups thousands with a comma", () => {
  expect(formatCount(1023)).toBe("1,023");
  expect(countOf(1, "host")).toBe("1 host");
  expect(countOf(12_000, "host")).toBe("12,000 hosts");
  expect(countOf(2, "entry", "entries")).toBe("2 entries");
});

test("a span names each unit that is not zero", () => {
  expect(formatSpan(0)).toBe("0s");
  expect(formatSpan(7200)).toBe("2h");
  expect(formatSpan(43 * 86400 + 23 * 3600 + 4 * 60 + 3)).toBe("43d 23h 4m 3s");
});

test("an age and an interval say when there is none", () => {
  expect(formatAge(null)).toBe("never");
  expect(formatAge(0)).toBe("just now");
  expect(formatAge(90)).toBe("1m 30s ago");
  expect(formatEvery(null)).toBeNull();
  expect(formatEvery(300)).toBe("every 5m");
});

test("a cron expression reads in words, or not at all", () => {
  expect(formatSchedule("15 4 * * *")).toBe("daily at 04:15 UTC");
  expect(formatSchedule("0 */4 * * *")).toBe("every 4h");
  expect(formatSchedule("not a schedule")).toBeNull();
});

test("bytes take the unit that fits", () => {
  expect(formatBytes(0)).toMatch(/^0/);
  expect(formatBytes(48_000_000)).toMatch(/MB$/);
});
