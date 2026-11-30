import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Suspense, type ReactNode } from "react";

import { createAppRouter, createQueryClient } from "@/app/router";
import type { Session } from "@/features/session/session";
import { AppToaster } from "@/shared/ui/toast";

import { server } from "./server";

export const staffSession: Session = { employeeId: 1, name: "홍길동", role: "STAFF", sharingShopMember: true };
export const adminSession: Session = { employeeId: null, name: "admin", role: "ADMIN", sharingShopMember: false };

export function givenSession(session: Session | null) {
  server.use(
    http.get("*/api/session", () =>
      session === null ? new HttpResponse(null, { status: 401 }) : HttpResponse.json(session),
    ),
  );
}

// Renders the real route tree at an address, the way a browser would open it.
export async function renderApp(path: string) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false } });
  const router = createAppRouter(queryClient);
  router.history = createMemoryHistory({ initialEntries: [path] });
  await router.load();
  const user = userEvent.setup();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, user, router, queryClient };
}

// Renders one component with a fresh query cache and a router, for screens tested without their route.
export async function renderWithProviders(ui: ReactNode) {
  const { createRootRoute, createRouter } = await import("@tanstack/react-router");
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false } });
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <>
          <Suspense fallback={null}>{ui}</Suspense>
          <AppToaster />
        </>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  const user = userEvent.setup();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, user, queryClient };
}
