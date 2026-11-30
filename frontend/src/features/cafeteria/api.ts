import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type components } from "@/shared/api";

export type ExchangePage = components["schemas"]["ExchangePage"];
export type Slot = components["schemas"]["Slot"];
export type ExchangeRequestView = components["schemas"]["RequestView"];
export type SupportSchedule = components["schemas"]["SupportSchedule"];

export const cafeteriaKeys = {
  exchange: (sourceId: number | undefined) => ["cafeteria", "exchange", sourceId ?? null] as const,
  schedule: (month: string | undefined) => ["cafeteria", "schedule", month ?? "this-month"] as const,
};

export const exchangeQueryOptions = (sourceId: number | undefined) =>
  queryOptions({
    queryKey: cafeteriaKeys.exchange(sourceId),
    queryFn: () =>
      unwrap(api.GET("/api/cafeteria-support/exchange", { params: { query: sourceId ? { sourceId } : {} } })),
  });

export const supportScheduleQueryOptions = (month: string | undefined) =>
  queryOptions({
    queryKey: cafeteriaKeys.schedule(month),
    queryFn: () => unwrap(api.GET("/api/cafeteria-support/schedule", { params: { query: month ? { month } : {} } })),
  });

// Each change answers with the whole exchange screen; it becomes the unselected screen and the schedule refreshes.
function useExchangeMutation<T>(send: (input: T) => Promise<ExchangePage>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (page) => {
      // The unselected screen takes the answer as is; screens with a chosen date are stale and refetch when opened.
      queryClient.setQueryData(cafeteriaKeys.exchange(undefined), page);
      void queryClient.invalidateQueries({
        queryKey: ["cafeteria", "exchange"],
        predicate: (query) => query.queryKey[2] !== null,
      });
      void queryClient.invalidateQueries({ queryKey: ["cafeteria", "schedule"] });
      void queryClient.invalidateQueries({ queryKey: ["sharing-shop"] });
    },
  });
}

export const useRequestExchange = () =>
  useExchangeMutation((body: { sourceId: number; targetId: number }) =>
    unwrap(api.POST("/api/cafeteria-support/exchange-requests", { body })),
  );

export const useAcceptExchange = () =>
  useExchangeMutation((id: number) =>
    unwrap(api.POST("/api/cafeteria-support/exchange-requests/{id}/acceptance", { params: { path: { id } } })),
  );

export const useDismissExchange = () =>
  useExchangeMutation((id: number) =>
    unwrap(api.DELETE("/api/cafeteria-support/exchange-requests/{id}", { params: { path: { id } } })),
  );
