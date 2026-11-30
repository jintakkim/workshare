import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AdminLeavePage } from "@/features/admin/AdminLeavePage";
import { adminLeaveQueryOptions } from "@/features/admin/api";

export const Route = createFileRoute("/_app/admin/leave")({
  staticData: { title: "휴가 일정" },
  validateSearch: z.object({
    employeeId: z.coerce.number().int().positive().optional().catch(undefined),
    date: z.iso.date().optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.query(adminLeaveQueryOptions(deps.employeeId, deps.date)),
  component: AdminLeaveRoute,
});

function AdminLeaveRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <AdminLeavePage
      employeeId={search.employeeId}
      date={search.date}
      onChange={(next) => void navigate({ search: next, replace: true, resetScroll: false })}
    />
  );
}
