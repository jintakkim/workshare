import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { givenSession, renderApp, staffSession } from "@/test/render";
import { server } from "@/test/server";

describe("로그인", () => {
  beforeEach(() => {
    givenSession(null);
  });

  it("이름과 비밀번호를 보내고 성공하면 역할에 맞는 첫 화면으로 간다", async () => {
    let received: unknown;
    document.cookie = "XSRF-TOKEN=token-from-cookie";
    let csrfHeader: string | null = null;
    server.use(
      http.post("*/api/session", async ({ request }) => {
        received = await request.json();
        csrfHeader = request.headers.get("X-XSRF-TOKEN");
        return HttpResponse.json(staffSession);
      }),
      http.get("*/api/today", () =>
        HttpResponse.json({
          date: "2026-11-04",
          serverNow: new Date().toISOString(),
          leaveCutoff: "08:49:00",
          cafeteriaSupportCutoff: "08:49:00",
          allocationResultTime: "08:50:00",
        }),
      ),
      http.get("*/api/sharing-shop/days/:date", () => new HttpResponse(null, { status: 500 })),
    );
    const { user, router } = await renderApp("/login");

    await user.type(screen.getByLabelText("이름"), "홍길동");
    await user.type(screen.getByLabelText("비밀번호"), "staff-password");
    await user.click(screen.getByRole("button", { name: "로그인" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/sharing-shop");
    });
    expect(received).toEqual({ name: "홍길동", password: "staff-password" });
    expect(csrfHeader).toBe("token-from-cookie");
  });

  it("틀리면 서버가 준 문구를 알리고 다시 입력하게 한다", async () => {
    server.use(
      http.post("*/api/session", () =>
        HttpResponse.json({ status: 401, detail: "이름 또는 비밀번호를 확인해주세요." }, { status: 401 }),
      ),
    );
    const { user } = await renderApp("/login");

    await user.type(screen.getByLabelText("이름"), "홍길동");
    await user.type(screen.getByLabelText("비밀번호"), "wrong");
    await user.click(screen.getByRole("button", { name: "로그인" }));

    expect(await screen.findByText("이름 또는 비밀번호를 확인해주세요.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "로그인" })).toBeEnabled();
  });

  it("빈 칸이 있으면 보내지 않고 빈 칸으로 커서를 옮긴다", async () => {
    const login = vi.fn();
    server.use(
      http.post("*/api/session", () => {
        login();
        return HttpResponse.json(staffSession);
      }),
    );
    const { user } = await renderApp("/login");

    await user.type(screen.getByLabelText("이름"), "홍길동");
    await user.click(screen.getByRole("button", { name: "로그인" }));

    expect(await screen.findByText("이름 또는 비밀번호를 확인해주세요.")).toBeInTheDocument();
    expect(screen.getByLabelText("비밀번호")).toHaveFocus();
    expect(login).not.toHaveBeenCalled();
  });

  it("비밀번호 보기 버튼으로 입력한 비밀번호를 확인할 수 있다", async () => {
    const { user } = await renderApp("/login");
    const password = screen.getByLabelText("비밀번호");

    await user.click(screen.getByRole("button", { name: "비밀번호 보기" }));
    expect(password).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "비밀번호 숨기기" }));
    expect(password).toHaveAttribute("type", "password");
  });

  it.each(["/login?logout=true", "/login?logout"])(
    "로그아웃하고 오면(%s) 한 번만 알리고 주소에서 표시를 지운다",
    async (path) => {
      const { router } = await renderApp(path);

      expect(await screen.findByText("로그아웃했어요.")).toBeInTheDocument();
      await waitFor(() => {
        expect(router.state.location.search).toEqual({});
      });
    },
  );

  it("이미 로그인한 사람에게는 로그인 화면 대신 첫 화면으로 보낸다", async () => {
    givenSession(staffSession);

    await renderApp("/login");

    expect(screen.queryByRole("heading", { name: "근무자 로그인" })).not.toBeInTheDocument();
  });
});
