// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { handleRequest, type ProxyEnv } from "./proxy.ts";

function createEnv() {
  const assets = vi.fn((request: Request) => Promise.resolve(new Response(`asset ${new URL(request.url).pathname}`)));
  const env: ProxyEnv = { API_ORIGIN: "https://api.example.test", ASSETS: { fetch: assets } };
  return { env, assets };
}

describe("Pages 프록시", () => {
  it("React가 그리는 화면은 빌드한 index.html로 답한다", async () => {
    const { env, assets } = createEnv();
    const origin = vi.fn<(request: Request) => Promise<Response>>();

    const response = await handleRequest(new Request("https://work.example.test/login?logout=true"), env, origin);

    expect(await response.text()).toBe("asset /");
    expect(assets).toHaveBeenCalledOnce();
    expect(origin).not.toHaveBeenCalled();
  });

  it("API와 아직 옮기지 않은 화면은 쿠키와 본문을 그대로 Spring으로 넘긴다", async () => {
    const { env } = createEnv();
    const origin = vi.fn<(request: Request) => Promise<Response>>(() =>
      Promise.resolve(new Response(null, { status: 204 })),
    );

    await handleRequest(
      new Request("https://work.example.test/api/session?x=1", {
        method: "POST",
        headers: { Cookie: "SESSION=abc", "X-XSRF-TOKEN": "token", "Content-Type": "application/json" },
        body: JSON.stringify({ name: "홍길동" }),
      }),
      env,
      origin,
    );

    const proxied = origin.mock.calls[0]?.[0];
    expect(proxied?.url).toBe("https://api.example.test/api/session?x=1");
    expect(proxied?.method).toBe("POST");
    expect(proxied?.redirect).toBe("manual");
    expect(proxied?.headers.get("Cookie")).toBe("SESSION=abc");
    expect(proxied?.headers.get("X-XSRF-TOKEN")).toBe("token");
    expect(proxied?.headers.get("X-Forwarded-Host")).toBe("work.example.test");
    expect(await proxied?.text()).toBe(JSON.stringify({ name: "홍길동" }));
  });

  it("React 화면 주소라도 페이지 요청이 아니면 Spring으로 넘긴다", async () => {
    const { env, assets } = createEnv();
    const origin = vi.fn<(request: Request) => Promise<Response>>(() =>
      Promise.resolve(new Response(null, { status: 302 })),
    );

    await handleRequest(new Request("https://work.example.test/logout", { method: "POST" }), env, origin);
    await handleRequest(
      new Request("https://work.example.test/login", { method: "POST", body: "name=a" }),
      env,
      origin,
    );

    expect(assets).not.toHaveBeenCalled();
    expect(origin).toHaveBeenCalledTimes(2);
  });

  it("Spring의 리다이렉트는 따라가지 않고 브라우저에 그대로 돌려준다", async () => {
    const { env } = createEnv();
    const origin = vi.fn(() =>
      Promise.resolve(
        new Response(null, { status: 302, headers: { Location: "/login", "Set-Cookie": "a=b; Path=/" } }),
      ),
    );

    const response = await handleRequest(new Request("https://work.example.test/api/session"), env, origin);

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/login");
    expect(response.headers.get("Set-Cookie")).toBe("a=b; Path=/");
  });
});
