import { useRouter } from "@tanstack/react-router";
import { useCallback } from "react";

// Back returns to the screen the person came from; a screen opened straight from a link goes to the fallback.
export function useGoBack(fallback: string) {
  const router = useRouter();
  return useCallback(() => {
    if (router.history.canGoBack()) router.history.back();
    else void router.navigate({ to: fallback, replace: true });
  }, [router, fallback]);
}
