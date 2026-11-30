import { createFileRoute, notFound } from "@tanstack/react-router";

import { AdminEmployeePage } from "@/features/admin/AdminEmployeePage";
import { adminEmployeeQueryOptions } from "@/features/admin/api";
import { messagesQueryOptions, profileQueryOptions } from "@/features/employee/api";

export const Route = createFileRoute("/_app/admin/employees/$employeeId")({
  staticData: { title: "직원 관리" },
  params: {
    parse: ({ employeeId }) => {
      const id = Number(employeeId);
      if (!Number.isInteger(id) || id <= 0) throw notFound();
      return { employeeId: id };
    },
    stringify: ({ employeeId }) => ({ employeeId: String(employeeId) }),
  },
  loader: async ({ context, params }) => {
    context.queryClient.query(messagesQueryOptions(params.employeeId)).catch(() => undefined);
    await Promise.all([
      context.queryClient.query(profileQueryOptions(params.employeeId)),
      context.queryClient.query(adminEmployeeQueryOptions(params.employeeId)),
    ]);
  },
  component: AdminEmployeeRoute,
});

function AdminEmployeeRoute() {
  const { employeeId } = Route.useParams();
  return <AdminEmployeePage employeeId={employeeId} />;
}
