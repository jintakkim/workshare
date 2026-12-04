import { queryOptions, useMutation, useQueryClient, type Query } from "@tanstack/react-query";

import { api, unwrap, type components } from "@/shared/api";
import type { IsoDate } from "@/shared/lib/dates";

type DayResponse = components["schemas"]["Day"];
export type Member = components["schemas"]["Member"];
export type TimePreference = components["schemas"]["Settings"]["timePreference"];
export type TimePreferenceSettings = components["schemas"]["Settings"];
export type ShiftEditor = components["schemas"]["ShiftEditor"];

export interface Day extends DayResponse {
  // How far the server's clock is ahead of this device, so the countdown ends when the server releases results.
  clockOffset: number;
}

const SETTLED_PHASES = new Set<Day["phase"]>(["READY", "OFF", "MISSING"]);
const PREPARING_FAST_POLLS = 15;

export const sharingShopKeys = {
  all: ["sharing-shop"] as const,
  day: (date: IsoDate) => [...sharingShopKeys.all, "day", date] as const,
  timePreference: () => [...sharingShopKeys.all, "time-preference"] as const,
};

async function fetchDay(date: IsoDate): Promise<Day> {
  const requestedAt = Date.now();
  const day = await unwrap(api.GET("/sharing-shop/days/{date}", { params: { path: { date } } }));
  const receivedAt = Date.now();
  return { ...day, clockOffset: Date.parse(day.serverNow) - (requestedAt + receivedAt) / 2 };
}

// A day only changes while it waits for the draw: poll then, and leave settled days alone.
function getRefetchInterval(query: Query<Day>): number | false {
  const day = query.state.data;
  if (!day) return false;
  if (day.phase === "WAITING") {
    const untilRelease = Date.parse(day.refreshAt) - (Date.now() + day.clockOffset);
    return Math.min(30_000, Math.max(50, untilRelease));
  }
  if (day.phase === "PREPARING") return query.state.dataUpdateCount < PREPARING_FAST_POLLS ? 2_000 : 15_000;
  return false;
}

export const dayQueryOptions = (date: IsoDate) =>
  queryOptions({
    queryKey: sharingShopKeys.day(date),
    queryFn: () => fetchDay(date),
    staleTime: (query) => (query.state.data && SETTLED_PHASES.has(query.state.data.phase) ? 5 * 60_000 : 0),
    refetchInterval: getRefetchInterval,
  });

export const timePreferenceQueryOptions = queryOptions({
  queryKey: sharingShopKeys.timePreference(),
  queryFn: () => unwrap(api.GET("/sharing-shop/time-preference")),
});

export function useSaveTimePreference() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (timePreference: TimePreference) =>
      unwrap(api.PUT("/sharing-shop/time-preference", { body: { timePreference } })),
    onSuccess: (settings) => {
      queryClient.setQueryData(sharingShopKeys.timePreference(), settings);
    },
  });
}

export const shiftEditorQueryOptions = (date: IsoDate) =>
  queryOptions({
    queryKey: [...sharingShopKeys.all, "shift-editor", date] as const,
    queryFn: () => unwrap(api.GET("/admin/sharing-shop/days/{date}", { params: { path: { date } } })),
    staleTime: 0,
  });

export function useSaveShifts(date: IsoDate) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { morning: number[]; evening: number[] }) =>
      unwrap(api.PUT("/admin/sharing-shop/days/{date}", { params: { path: { date } }, body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sharingShopKeys.all }),
  });
}
