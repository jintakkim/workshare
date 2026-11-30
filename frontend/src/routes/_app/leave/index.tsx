import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { scheduleQueryOptions } from "@/features/schedule/api";
import { CalendarPage } from "@/features/schedule/CalendarPage";
import { useGoBack } from "@/shared/lib/useGoBack";

export const Route = createFileRoute("/_app/leave/")({
  staticData: { title: "내 일정" },
  validateSearch: z.object({ date: z.iso.date().optional().catch(undefined) }),
  beforeLoad: ({ context }) => {
    if (context.session.role === "ADMIN") throw redirect({ to: "/admin/leave" });
  },
  loader: ({ context }) => context.queryClient.query(scheduleQueryOptions),
  component: CalendarRoute,
});

function CalendarRoute() {
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  const goBack = useGoBack("/leave");
  // The open day lives in the address, so the back gesture closes it like on the iPhone. Moving between days
  // replaces the entry and closing goes back, so one back step always leaves the day for the screen before it.
  return (
    <CalendarPage
      openDate={date}
      onOpenDate={(next) => {
        if (next === undefined) goBack();
        else void navigate({ search: { date: next }, replace: date !== undefined });
      }}
    />
  );
}
