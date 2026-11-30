import { describe, expect, it } from "vitest";

import { calculateServiceEndDate } from "./serviceEnd";

describe("calculateServiceEndDate", () => {
  it.each([
    ["2025-02-05", "2026-11-04"],
    ["2026-05-31", "2028-02-29"],
    ["2027-05-31", "2029-02-28"],
    ["2025-01-01", "2026-09-30"],
  ])("%s에 소집하면 %s에 소집해제한다", (start, end) => {
    expect(calculateServiceEndDate(start)).toBe(end);
  });
});
