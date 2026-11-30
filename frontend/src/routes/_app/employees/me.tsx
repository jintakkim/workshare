import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/employees/me")({
  beforeLoad: ({ context }) => {
    const id = context.session.employeeId;
    throw id === null
      ? redirect({ to: "/employees" })
      : redirect({ to: "/employees/$employeeId", params: { employeeId: id }, replace: true });
  },
});
