import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { teamScheduleQueryOptions } from "@/features/schedule/api";
import { getTeamMonthStarts } from "@/features/schedule/marks";
import { TeamSchedulePage } from "@/features/schedule/TeamSchedulePage";
import { todayQueryOptions } from "@/features/today/today";
import { useGoBack } from "@/shared/lib/useGoBack";

export const Route = createFileRoute("/_app/leave/team")({
  staticData: { title: "전체 일정" },
  validateSearch: z.object({ date: z.iso.date().optional().catch(undefined) }),
  loader: async ({ context }) => {
    const today = await context.queryClient.query(todayQueryOptions);
    await Promise.all(
      getTeamMonthStarts(today.date).map((start) => context.queryClient.query(teamScheduleQueryOptions(start))),
    );
    return today.date;
  },
  component: TeamScheduleRoute,
});

function TeamScheduleRoute() {
  const today = Route.useLoaderData();
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  const goBack = useGoBack("/leave/team");
  // Like my own calendar: opening a day adds one step, moving between days replaces it, and closing goes back.
  return (
    <TeamSchedulePage
      today={today}
      openDate={date}
      onOpenDate={(next) => {
        if (next === undefined) goBack();
        else void navigate({ search: { date: next }, replace: date !== undefined });
      }}
    />
  );
}
