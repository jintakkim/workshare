import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { components } from "@/shared/api";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

import { DayContent } from "./DayContent";

type Day = components["schemas"]["Day"];

const member = (id: number, name: string, attendance = "정상 출근") => ({ id, name, attendance, photoVersion: null });

function givenDay(overrides: Partial<Day>) {
  const day: Day = {
    date: "2026-11-04",
    today: "2026-11-04",
    serverNow: new Date().toISOString(),
    refreshAt: new Date(Date.now() + 3_725_000).toISOString(),
    phase: "READY",
    workingDay: true,
    offReason: "토·일요일은 쉬는 날이에요.",
    morningSlots: 2,
    eveningSlots: 2,
    morningHours: "09:00~12:00",
    eveningHours: "14:00~16:45",
    participants: [],
    leaves: [],
    morning: [],
    evening: [],
    warnings: [],
    excluded: [],
    ...overrides,
  };
  server.use(http.get("*/api/sharing-shop/days/:date", () => HttpResponse.json(day)));
}

describe("나눔가게 하루 내용", () => {
  it("결과가 나오면 오전·오후 명단을 보여주고 내 이름에 '나'를 붙인다", async () => {
    givenDay({
      morning: [member(1, "홍길동"), member(2, "김민수")],
      evening: [member(3, "이서연", "오전 반차")],
      leaves: [member(4, "박준호", "연차")],
    });
    await renderWithProviders(<DayContent date="2026-11-04" me={1} resultTime="08:50" />);

    const morning = await screen.findByRole("region", { name: "오전" });
    expect(morning).toHaveTextContent("오전2명");
    expect(screen.getByRole("link", { name: /홍길동나/ })).toHaveAttribute("href", "/employees/1");
    expect(screen.getByRole("region", { name: "오후" })).toHaveTextContent("오전 반차");
    expect(screen.getByRole("region", { name: "휴가" })).toHaveTextContent("박준호연차");
  });

  it("공개 전에는 남은 시간을 세고 참여 예정 인원을 보여준다", async () => {
    givenDay({ phase: "WAITING", participants: [member(1, "홍길동")] });
    await renderWithProviders(<DayContent date="2026-11-04" me={null} resultTime="08:50" />);

    expect(await screen.findByRole("timer")).toHaveTextContent(/^01:02:0\d$/);
    expect(screen.getByText("08:50에 오전·오후 담당이 공개돼요.")).toBeInTheDocument();
    expect(screen.getByText("오전 2명 · 오후 2명 배정 예정")).toBeInTheDocument();
  });

  it("쉬는 날은 이유만 보여준다", async () => {
    givenDay({ phase: "OFF", workingDay: false, offReason: "개천절" });
    await renderWithProviders(<DayContent date="2026-10-03" me={null} resultTime="08:50" />);

    expect(await screen.findByText("쉬는 날이에요")).toBeInTheDocument();
    expect(screen.getByText("개천절")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "참여 예정" })).not.toBeInTheDocument();
  });

  it("불러오지 못하면 서버 문구와 다시 확인 버튼을 보여준다", async () => {
    server.use(
      http.get("*/api/sharing-shop/days/:date", () =>
        HttpResponse.json({ status: 500, detail: "잠시 후 다시 시도해 주세요." }, { status: 500 }),
      ),
    );
    await renderWithProviders(<DayContent date="2026-11-04" me={null} resultTime="08:50" />);

    expect(await screen.findByText("잠시 후 다시 시도해 주세요.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다시 확인" })).toBeEnabled();
  });
});
