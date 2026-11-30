import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

import { NotificationSettingsPage } from "./NotificationSettingsPage";

const setting = (enabled: boolean) => [
  { code: "BOILER_ON_OVERDUE", label: "보일러 켜기", description: "09:05부터 기계실 직원에게", enabled },
];

describe("관리자 알림 설정", () => {
  it("스위치를 누르면 그 알림을 끄고 알린다", async () => {
    let sent: unknown;
    server.use(
      http.get("*/api/admin/notifications", () => HttpResponse.json(setting(true))),
      http.put("*/api/admin/notifications/BOILER_ON_OVERDUE", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(setting(false));
      }),
    );
    const { user } = await renderWithProviders(<NotificationSettingsPage />);

    const toggle = await screen.findByRole("switch", { name: "보일러 켜기 알림" });
    expect(toggle).toBeChecked();
    await user.click(toggle);

    expect(await screen.findByText("보일러 켜기 알림을 껐어요.")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole("switch", { name: "보일러 켜기 알림" })).not.toBeChecked();
    });
    expect(sent).toEqual({ enabled: false });
  });
});
