import { describe, expect, it } from "vitest";

import { withDirection } from "./korean";

describe("withDirection", () => {
  it.each([
    ["연차", "연차로"],
    ["오전 반차", "오전 반차로"],
    ["병가", "병가로"],
    ["정상 출근", "정상 출근으로"],
    ["식당지원", "식당지원으로"],
    ["휴일", "휴일로"],
  ])("%s → %s", (word, expected) => {
    expect(withDirection(word)).toBe(expected);
  });
});
