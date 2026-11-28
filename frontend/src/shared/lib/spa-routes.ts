// Paths the React app draws. Every other address still goes to the Spring server until its screen moves here,
// so the Vite dev server and the Pages Function both read this list to decide what to proxy.
export const SPA_PATHS = ["/login"] as const;

export function isSpaPath(pathname: string): boolean {
  return SPA_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
