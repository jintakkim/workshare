import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type components } from "@/shared/api";

export type PayView = components["schemas"]["PayView"];

export const payQueryOptions = (month: string | undefined) =>
  queryOptions({
    queryKey: ["pay", month ?? "next"] as const,
    queryFn: () => unwrap(api.GET("/api/pay", { params: { query: month ? { month } : {} } })),
  });

export function useSaveTransportFee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dailyTransportFee: number) =>
      unwrap(api.PUT("/api/pay/transport-fee", { body: { dailyTransportFee } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pay"] }),
  });
}
