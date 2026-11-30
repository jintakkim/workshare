import { createFileRoute } from "@tanstack/react-router";

import { AdminEmployeesPage } from "@/features/admin/AdminEmployeesPage";
import { adminEmployeesQueryOptions } from "@/features/admin/api";

export const Route = createFileRoute("/_app/admin/employees/")({
  staticData: { title: "직원" },
  loader: ({ context }) => context.queryClient.query(adminEmployeesQueryOptions),
  component: AdminEmployeesPage,
});
