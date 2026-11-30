import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

import { TimePreferencePage } from "./TimePreferencePage";

describe("선호 시간대", () => {
  it("고르면 그 자리에서 저장하고 알린다", async () => {
    let saved: unknown;
    server.use(
      http.get("*/api/sharing-shop/time-preference", () =>
        HttpResponse.json({ timePreference: "ANY", canChange: true, reason: null }),
      ),
      http.put("*/api/sharing-shop/time-preference", async ({ request }) => {
        saved = await request.json();
        return HttpResponse.json({ timePreference: "EVENING", canChange: true, reason: null });
      }),
    );
    const { user } = await renderWithProviders(<TimePreferencePage />);

    expect(await screen.findByRole("radio", { name: "상관없음" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "오후 선호" }));

    expect(await screen.findByText("선호 시간대를 저장했어요. 다음 추첨부터 반영돼요.")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole("radio", { name: "오후 선호" })).toBeChecked();
    });
    expect(saved).toEqual({ timePreference: "EVENING" });
  });

  it("나눔가게 담당이 아니면 고를 수 없다고 알린다", async () => {
    server.use(
      http.get("*/api/sharing-shop/time-preference", () =>
        HttpResponse.json({ timePreference: "ANY", canChange: false, reason: "담당 아님" }),
      ),
    );
    await renderWithProviders(<TimePreferencePage />);

    expect(await screen.findByText("선호 시간대는 나눔가게 담당 직원만 고를 수 있어요.")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });
});
