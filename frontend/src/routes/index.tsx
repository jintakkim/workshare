import { createFileRoute, redirect } from "@tanstack/react-router";

import { sessionQueryOptions } from "@/features/session/session";

// The bare address opens each role's home: the sharing shop for staff, leave schedule for the administrator.
export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.query(sessionQueryOptions);
    if (!session) throw redirect({ to: "/login" });
    throw redirect({ to: session.role === "ADMIN" ? "/admin/leave" : "/sharing-shop" });
  },
});
