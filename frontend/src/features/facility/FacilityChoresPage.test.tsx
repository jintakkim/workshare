import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

import { FacilityChoresPage } from "./FacilityChoresPage";

const chore = (completed: boolean) => ({
  code: "BOILER_ON",
  label: "보일러 켜기",
  dueTime: "09:00:00",
  completedBy: completed ? "홍길동" : null,
  completedTime: completed ? "09:03" : null,
  openTime: "08:30:00",
  overdue: !completed,
  onDuty: !completed,
  completable: !completed,
});
const board = (completed: boolean) => ({
  date: "2026-11-30",
  workingDay: true,
  chores: [chore(completed)],
  history: [],
});

describe("기계실 업무", () => {
  it("출근한 기계실 직원이 완료를 누르면 누가 언제 했는지 남는다", async () => {
    server.use(
      http.get("*/facility-chores", () => HttpResponse.json(board(false))),
      http.post("*/facility-chores/BOILER_ON/completions", () => HttpResponse.json(board(true))),
    );
    const { user } = await renderWithProviders(<FacilityChoresPage />);

    expect(await screen.findByText("아직 완료되지 않았어요")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "완료" }));

    expect(await screen.findByText("09:03 · 홍길동 완료")).toBeInTheDocument();
    expect(screen.getByText("보일러 켜기 완료를 기록했어요.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "완료" })).not.toBeInTheDocument();
  });
});
