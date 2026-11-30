import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type components } from "@/shared/api";
import type { Attendance } from "@/shared/lib/attendance";
import type { IsoDate } from "@/shared/lib/dates";

export type ScheduleMonth = components["schemas"]["ScheduleMonth"];
export type DayCell = components["schemas"]["DayCell"];
export type LeaveHistory = components["schemas"]["LeaveHistory"];
export type TeamMonth = components["schemas"]["Month"];

export const scheduleKeys = {
  months: ["schedule", "months"] as const,
  history: ["schedule", "leave-history"] as const,
  team: (date: IsoDate | undefined) => ["schedule", "team", date ?? "today"] as const,
};

export const scheduleQueryOptions = queryOptions({
  queryKey: scheduleKeys.months,
  queryFn: () => unwrap(api.GET("/api/schedule")),
});

export const leaveHistoryQueryOptions = queryOptions({
  queryKey: scheduleKeys.history,
  queryFn: () => unwrap(api.GET("/api/leave-history")),
});

export const teamScheduleQueryOptions = (date: IsoDate | undefined) =>
  queryOptions({
    queryKey: scheduleKeys.team(date),
    queryFn: () => unwrap(api.GET("/api/team-schedule", { params: { query: date ? { date } : {} } })),
  });

// The saved day replaces its cell in the cached months, so the calendar and week row update without a reload.
export function useSaveDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, attendance }: { date: IsoDate; attendance: Attendance }) =>
      unwrap(api.PUT("/api/schedule/days/{date}", { params: { path: { date } }, body: { attendance } })),
    onSuccess: ({ day }) => {
      queryClient.setQueryData<ScheduleMonth[]>(scheduleKeys.months, (months) =>
        months?.map((month) => ({
          ...month,
          cells: month.cells.map((cell) => (cell.date === day.date ? day : cell)),
        })),
      );
      void queryClient.invalidateQueries({ queryKey: ["schedule", "leave-history"] });
      void queryClient.invalidateQueries({ queryKey: ["schedule", "team"] });
      void queryClient.invalidateQueries({ queryKey: ["sharing-shop"] });
    },
  });
}
