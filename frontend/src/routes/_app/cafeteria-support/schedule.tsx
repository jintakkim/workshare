import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { supportScheduleQueryOptions } from "@/features/cafeteria/api";
import { SupportSchedulePage } from "@/features/cafeteria/SupportSchedulePage";
import { getPageMonths, getWeekStart } from "@/features/cafeteria/week";
import { todayQueryOptions } from "@/features/today/today";

export const Route = createFileRoute("/_app/cafeteria-support/schedule")({
  staticData: { title: "식당지원표" },
  validateSearch: z.object({ week: z.iso.date().optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: async ({ context, deps }) => {
    const today = await context.queryClient.query(todayQueryOptions);
    const weekStart = getWeekStart(deps.week ?? today.date);
    await Promise.all(
      getPageMonths(weekStart).map((month) => context.queryClient.query(supportScheduleQueryOptions(month))),
    );
    return { today: today.date, weekStart };
  },
  component: SupportScheduleRoute,
});

function SupportScheduleRoute() {
  const { today, weekStart } = Route.useLoaderData();
  const { session } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  return (
    <SupportSchedulePage
      today={today}
      weekStart={weekStart}
      me={session.role === "STAFF" ? session.employeeId : null}
      onWeekChange={(next) => void navigate({ search: next ? { week: next } : {}, replace: true })}
    />
  );
}
