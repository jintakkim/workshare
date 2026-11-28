import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { createAppRouter, createQueryClient } from "@/app/router";
import type { Session } from "@/features/session/session";

import { server } from "./server";

export const staffSession: Session = { employeeId: 1, name: "홍길동", role: "STAFF" };
export const adminSession: Session = { employeeId: null, name: "admin", role: "ADMIN" };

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
