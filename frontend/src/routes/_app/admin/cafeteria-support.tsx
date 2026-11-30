import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { supportRosterQueryOptions } from "@/features/admin/api";
import { SupportRosterPage } from "@/features/admin/SupportRosterPage";

export const Route = createFileRoute("/_app/admin/cafeteria-support")({
  staticData: { title: "식당지원표" },
  validateSearch: z.object({
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional()
      .catch(undefined),
  }),
  loaderDeps: ({ search }) => ({ month: search.month }),
  loader: ({ context, deps }) => context.queryClient.query(supportRosterQueryOptions(deps.month)),
  component: SupportRosterRoute,
});

function SupportRosterRoute() {
  const { month } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <SupportRosterPage
      month={month}
      onMonthChange={(next) => void navigate({ search: next ? { month: next } : {}, replace: true })}
    />
  );
}
