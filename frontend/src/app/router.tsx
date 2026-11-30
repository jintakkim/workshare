import { QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";

import { RouteError } from "@/app/RouteError";
import { routeTree } from "@/routeTree.gen";
import { ApiError } from "@/shared/api";
import { leaveTo } from "@/shared/lib/browser";

export function createQueryClient() {
  return new QueryClient({
    // A session that ran out while the app was open sends the person back to sign in.
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (error instanceof ApiError && error.isUnauthorized && query.queryKey[0] !== "session") {
          const here = window.location.pathname + window.location.search;
          leaveTo(here === "/" ? "/login" : `/login?redirect=${encodeURIComponent(here)}`);
        }
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // A business error or an expired session will not fix itself on retry.
        retry: (failureCount, error) => !(error instanceof ApiError && error.status < 500) && failureCount < 2,
        refetchOnWindowFocus: true,
      },
    },
  });
}

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: "intent",
    // Route loaders read through the query cache, so the router keeps no copy of its own.
    defaultPreloadStaleTime: 0,
    defaultPendingMs: 400,
    scrollRestoration: true,
    defaultErrorComponent: RouteError,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
