import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type components } from "@/shared/api";

export type ChoreBoard = components["schemas"]["Board"];

export const facilityKeys = {
  board: ["facility", "board"] as const,
};

export const choreBoardQueryOptions = queryOptions({
  queryKey: facilityKeys.board,
  queryFn: () => unwrap(api.GET("/api/facility-chores")),
  // Someone else on duty may finish a chore, so the board refreshes while it is open.
  refetchInterval: 60_000,
});

export function useCompleteChore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      unwrap(api.POST("/api/facility-chores/{chore}/completions", { params: { path: { chore: code } } })),
    onSuccess: (board) => {
      queryClient.setQueryData(facilityKeys.board, board);
    },
  });
}
