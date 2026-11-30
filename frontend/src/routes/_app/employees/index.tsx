import { createFileRoute } from "@tanstack/react-router";

import { employeesQueryOptions } from "@/features/employee/api";
import { EmployeesPage } from "@/features/employee/EmployeesPage";

export const Route = createFileRoute("/_app/employees/")({
  staticData: { title: "직원 프로필" },
  loader: ({ context }) => context.queryClient.query(employeesQueryOptions),
  component: EmployeesPage,
});
