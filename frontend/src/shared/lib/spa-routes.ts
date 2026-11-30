// Paths the React app draws; every other address (the API) goes to the Spring server. The Vite dev server and
// the Pages Function both read this list to decide what to proxy.
export const SPA_PATHS = [
  "/login",
  "/sharing-shop",
  "/admin",
  "/leave",
  "/cafeteria-support",
  "/employees",
  "/facility-chores",
  "/pay",
] as const;

export function isSpaPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return SPA_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
