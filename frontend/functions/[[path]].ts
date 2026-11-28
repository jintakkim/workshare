import { handleRequest, type ProxyEnv } from "../edge/proxy.ts";

export const onRequest: PagesFunction<ProxyEnv> = ({ request, env }) =>
  handleRequest(request, env, (proxied) => fetch(proxied));
