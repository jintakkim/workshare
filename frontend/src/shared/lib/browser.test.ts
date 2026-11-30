import { describe, expect, it } from "vitest";

import { getSafeReturnPath } from "./browser";

describe("로그인 뒤 돌아갈 주소", () => {
  it("이 사이트 안의 화면만 받는다", () => {
    expect(getSafeReturnPath("/facility-chores")).toBe("/facility-chores");
    expect(getSafeReturnPath("/leave?date=2026-12-01")).toBe("/leave?date=2026-12-01");
    expect(getSafeReturnPath("//evil.example")).toBeUndefined();
    expect(getSafeReturnPath("https://evil.example")).toBeUndefined();
    expect(getSafeReturnPath("/login")).toBeUndefined();
    expect(getSafeReturnPath(undefined)).toBeUndefined();
  });
});
