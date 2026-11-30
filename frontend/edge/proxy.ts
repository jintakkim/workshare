import { isSpaPath } from "../src/shared/lib/spa-routes.ts";

export interface ProxyEnv {
  // The Spring server's public address behind Cloudflare Tunnel, for example https://api.example.com.
  API_ORIGIN: string;
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

type Fetch = (request: Request) => Promise<Response>;

// One address for the whole site: screens the React app draws come from the Pages build, and everything
// else (the API and screens not moved yet) goes to Spring, so cookies and CSRF stay first-party.
export async function handleRequest(request: Request, env: ProxyEnv, fetchOrigin: Fetch): Promise<Response> {
  const url = new URL(request.url);
  const pageLoad = request.method === "GET" || request.method === "HEAD";
  if (pageLoad && isSpaPath(url.pathname)) {
    return env.ASSETS.fetch(new Request(new URL("/", url), request));
  }

  const target = new URL(url.pathname + url.search, env.API_ORIGIN);
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.set("X-Forwarded-Host", url.host);
  headers.set("X-Forwarded-Proto", url.protocol.replace(":", ""));
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  return fetchOrigin(
    new Request(target, {
      method: request.method,
      headers,
      // Buffered rather than streamed: bodies here are small forms and photos of at most 16MB.
      body: hasBody ? await request.arrayBuffer() : null,
      // Spring's redirects are relative, so the browser follows them on this address, not the tunnel's.
      redirect: "manual",
    }),
  );
}
