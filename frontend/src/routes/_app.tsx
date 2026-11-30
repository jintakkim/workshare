import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";

import { AppShell } from "@/app/shell/AppShell";
import { sessionQueryOptions } from "@/features/session/session";

// Every signed-in screen sits under this layout: it checks the session once and draws the menu around the page.
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.query(sessionQueryOptions);
    // Opened from a notification or a link while signed out, the screen asked for opens after signing in.
    if (!session) throw redirect({ to: "/login", search: location.href === "/" ? {} : { redirect: location.href } });
    return { session };
  },
  component: AppLayout,
});

function AppLayout() {
  const { session } = Route.useRouteContext();
  const pathname = useLocation({ select: (location) => location.pathname });
  return (
    <AppShell session={session} pathname={pathname}>
      <Outlet />
    </AppShell>
  );
}
