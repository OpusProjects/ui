import { expect, test } from "@playwright/test";
import {
  cachedHealth,
  taskHealth,
} from "../../packages/console/src/lib/health";

const failed = { consecutive_failures: 2, last_success_age_seconds: 60 };
const worked = { consecutive_failures: 0, last_success_age_seconds: 60 };

test("a failure outranks data that is still fresh", () => {
  expect(cachedHealth(true, true, failed)).toBe("failing");
  expect(cachedHealth(true, true, worked)).toBe("fresh");
  expect(cachedHealth(true, false, worked)).toBe("stale");
  expect(cachedHealth(false, false, null)).toBe("pending");
});

test("work without data last worked, failed, or has not run", () => {
  expect(taskHealth(failed)).toBe("failing");
  expect(taskHealth(worked)).toBe("fresh");
  expect(taskHealth({ consecutive_failures: 0 })).toBe("pending");
  expect(taskHealth(undefined)).toBe("pending");
});
