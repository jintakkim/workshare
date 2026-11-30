import { describe, expect, it } from "vitest";

import { parseWarning } from "./warnings";

describe("parseWarning", () => {
  it("시간대와 제목, 설명을 나눈다", () => {
    expect(parseWarning("오전 기계실 인원 부족: 상주할 직원이 없습니다.")).toEqual({
      shift: "오전",
      title: "기계실 인원 부족",
      detail: "상주할 직원이 없습니다.",
    });
  });

  it("시간대가 없으면 제목과 설명만 나눈다", () => {
    expect(parseWarning("업무 인원 부족: 한 명만 배정되었습니다.")).toMatchObject({
      shift: undefined,
      title: "업무 인원 부족",
    });
  });

  it("형식이 다르면 문장 전체를 제목으로 둔다", () => {
    const text = "오후 담당 홍길동 님이 연차예요. 대신할 사람을 정해주세요.";
    expect(parseWarning(text)).toEqual({ shift: undefined, title: text, detail: undefined });
  });
});
