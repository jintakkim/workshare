import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

// Every administrator screen sits here; staff who open an admin address land on their own home instead.
export const Route = createFileRoute("/_app/admin")({
  beforeLoad: ({ context }) => {
    if (context.session.role !== "ADMIN") throw redirect({ to: "/sharing-shop" });
  },
  component: Outlet,
});
