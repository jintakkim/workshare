import { useRouter } from "@tanstack/react-router";
import type { ComponentPropsWithRef, MouseEvent } from "react";

import { isSpaPath } from "@/shared/lib/spa-routes";

type AppLinkProps = Omit<ComponentPropsWithRef<"a">, "href"> & { href: string };

// While screens move over one by one, a link either stays inside the React app or loads a Spring page.
export function AppLink({ href, onClick, onMouseEnter, onFocus, ...props }: AppLinkProps) {
  const router = useRouter();
  const inApp = isSpaPath(new URL(href, window.location.origin).pathname);

  const preload = () => {
    if (inApp) void router.preloadRoute({ to: href });
  };
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
    if (!inApp || event.defaultPrevented || modified || props.target === "_blank") return;
    event.preventDefault();
    void router.navigate({ to: href });
  };

  return (
    <a
      {...props}
      href={href}
      onClick={handleClick}
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        preload();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        preload();
      }}
    />
  );
}
