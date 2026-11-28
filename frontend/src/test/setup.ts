import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { toast } from "sonner";
import { afterAll, afterEach, beforeAll } from "vitest";

import { server } from "./server";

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
