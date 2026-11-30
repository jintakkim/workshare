import { QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createQueryClient } from "@/app/router";
import type { Session } from "@/features/session/session";
import { adminSession, staffSession } from "@/test/render";
import { server } from "@/test/server";

import { MenuSheet } from "./MenuSheet";

async function renderMenu(session: Session, pathname: string) {
  const rootRoute = createRootRoute({ component: Outlet });
  const pageRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "$",
    component: () => <MenuSheet session={session} pathname={pathname} />,
  });
  const loginRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "login",
    component: () => <p>로그인 화면</p>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([pageRoute, loginRoute]),
    history: createMemoryHistory({ initialEntries: [pathname] }),
  });
  await router.load();
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "메뉴 열기" }));
  return { user, router, menu: screen.getByRole("dialog", { name: "메뉴" }) };
}

describe("메뉴", () => {
  it("직원 메뉴는 지금 화면이 든 묶음을 펼치고 그 화면을 표시한다", async () => {
    const { menu } = await renderMenu(staffSession, "/leave/history");

    const current = within(menu).getByRole("link", { name: "휴가 사용 내역" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(within(menu).getByRole("button", { name: "내 일정" })).toHaveAttribute("aria-expanded", "true");
    expect(within(menu).getByRole("button", { name: "나눔가게 활동" })).toHaveAttribute("aria-expanded", "false");
    expect(within(menu).getByRole("link", { name: "내 월급 조회" })).toHaveAttribute("href", "/pay");
    expect(within(menu).queryByRole("link", { name: "휴일" })).not.toBeInTheDocument();
  });

  it("관리자 메뉴는 관리 기능과 일반 화면 보기를 보여 준다", async () => {
    const { user, menu } = await renderMenu(adminSession, "/admin/holidays");

    expect(within(menu).getByRole("link", { name: "휴일" })).toHaveAttribute("aria-current", "page");
    expect(within(menu).getByRole("link", { name: "일반 화면 보기" })).toHaveAttribute("href", "/sharing-shop");
    await user.click(within(menu).getByRole("button", { name: "나눔가게 활동" }));
    expect(within(menu).getByRole("link", { name: "배정" })).toHaveAttribute("href", "/admin/sharing-shop");
    expect(within(menu).queryByRole("link", { name: "선호 시간대" })).not.toBeInTheDocument();
  });

  it("나눔가게 담당이 아닌 직원에게는 선호 시간대를 보여 주지 않는다", async () => {
    const { user, menu } = await renderMenu({ ...staffSession, sharingShopMember: false }, "/pay");

    await user.click(within(menu).getByRole("button", { name: "나눔가게 활동" }));
    expect(within(menu).getByRole("link", { name: "배정" })).toHaveAttribute("href", "/sharing-shop");
    expect(within(menu).queryByRole("link", { name: "선호 시간대" })).not.toBeInTheDocument();
  });

  it("닫기 버튼과 Esc로 닫힌다", async () => {
    const { user } = await renderMenu(staffSession, "/pay");

    await user.click(screen.getByRole("button", { name: "메뉴 닫기" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: "메뉴 열기" }));
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("로그아웃하면 세션을 지우고 로그인 화면으로 간다", async () => {
    let loggedOut = false;
    server.use(
      http.delete("*/api/session", () => {
        loggedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, router, menu } = await renderMenu(staffSession, "/pay");

    await user.click(within(menu).getByRole("button", { name: "로그아웃" }));

    expect(await screen.findByText("로그인 화면")).toBeInTheDocument();
    expect(loggedOut).toBe(true);
    expect(router.state.location.search).toEqual({ logout: true });
  });
});
