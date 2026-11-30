import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet, useMatches } from "@tanstack/react-router";
import { useEffect } from "react";

import { AppToaster } from "@/shared/ui/toast";

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    // Shown in the browser tab as "나눔가게 · 장복인간".
    title?: string;
  }
}

function useDocumentTitle() {
  const title = useMatches({
    select: (matches) => matches.findLast((match) => match.staticData.title)?.staticData.title,
  });
  useEffect(() => {
    document.title = title ? `${title} · 장복인간` : "장복인간";
  }, [title]);
}

function RootLayout() {
  useDocumentTitle();
  return (
    <>
      <Outlet />
      <AppToaster />
    </>
  );
}
