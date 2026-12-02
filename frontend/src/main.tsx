import "@/app/styles/global.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { createAppRouter, createQueryClient } from "@/app/router";

const queryClient = createQueryClient();
const router = createAppRouter(queryClient);

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element.");

// No fetch handler in the worker: pages and data always come fresh, so nobody sees a stale roster.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}

// The splash from index.html stays until the first screen has its data.
const splash = document.getElementById("splash");
if (splash) {
  const unsubscribe = router.subscribe("onResolved", () => {
    unsubscribe();
    splash.classList.add("done");
    setTimeout(() => {
      splash.remove();
    }, 200);
  });
}

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
