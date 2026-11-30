import { queryOptions } from "@tanstack/react-query";

import { api, unwrap, type components } from "@/shared/api";

export type Today = components["schemas"]["TodayResponse"];

export const todayQueryOptions = queryOptions({
  queryKey: ["today"],
  queryFn: () => unwrap(api.GET("/api/today")),
  // "Today" turns over at midnight; a minute of staleness keeps navigation instant without missing it for long.
  staleTime: 60_000,
});
