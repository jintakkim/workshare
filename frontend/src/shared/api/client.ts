import createClient, { type Middleware } from "openapi-fetch";

import { readCookie } from "@/shared/lib/cookies";

import { toApiError } from "./errors";
import type { paths } from "./schema.gen";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Spring keeps the CSRF token in a readable cookie and expects it back in this header on every change.
const csrfMiddleware: Middleware = {
  onRequest({ request }) {
    if (SAFE_METHODS.has(request.method)) return request;
    const token = readCookie("WORKSHARE-XSRF");
    if (token !== undefined) request.headers.set("X-XSRF-TOKEN", token);
    return request;
  },
};

// The Spring server has its own address (.env.production); tests fall back to this page's address.
export const API_ORIGIN: string = import.meta.env.VITE_API_ORIGIN ?? window.location.origin;

export const api = createClient<paths>({
  baseUrl: API_ORIGIN,
  // The login cookie lives on the API's address, so every call carries it across.
  credentials: "include",
  headers: { Accept: "application/json" },
  // Looked up on every call rather than captured once, so test doubles and service workers see each request.
  fetch: (request) => globalThis.fetch(request),
});
api.use(csrfMiddleware);

interface FetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

// openapi-fetch returns failures as values; queries and mutations want them thrown with the server's message.
export async function unwrap<T>(request: Promise<FetchResult<T>>): Promise<T> {
  const { data, error, response } = await request;
  if (!response.ok) throw toApiError(response, error);
  return data as T;
}
