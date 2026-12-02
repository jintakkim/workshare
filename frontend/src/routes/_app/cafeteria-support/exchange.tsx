import { createFileRoute, redirect } from "@tanstack/react-router";

import { exchangeQueryOptions } from "@/features/cafeteria/api";
import { ExchangeRequestsPage } from "@/features/cafeteria/ExchangePage";

export const Route = createFileRoute("/_app/cafeteria-support/exchange")({
  staticData: { title: "받은·보낸 요청" },
  beforeLoad: ({ context }) => {
    if (context.session.role === "ADMIN") throw redirect({ to: "/cafeteria-support/schedule" });
  },
  loader: ({ context }) => context.queryClient.query(exchangeQueryOptions(undefined)),
  component: ExchangeRequestsPage,
});
