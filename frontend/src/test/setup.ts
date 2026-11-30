import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { toast } from "sonner";
import { afterAll, afterEach, beforeAll } from "vitest";

import { server } from "./server";

// jsdom has no media queries; screens ask for reduced motion and display mode, which a test treats as "no".
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  // Sonner keeps its queue outside React, so a toast from one test would show up in the next.
  toast.dismiss();
  server.resetHandlers();
  if (typeof document === "undefined") return;
  cleanup();
  document.cookie.split(";").forEach((cookie) => {
    document.cookie = `${cookie.split("=")[0]?.trim() ?? ""}=; max-age=0; path=/`;
  });
});
afterAll(() => {
  server.close();
});
