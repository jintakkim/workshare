import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { exchangeQueryOptions } from "@/features/cafeteria/api";
import { MySupportPage } from "@/features/cafeteria/ExchangePage";

export const Route = createFileRoute("/_app/cafeteria-support/")({
  staticData: { title: "내 식당지원 일정" },
  validateSearch: z.object({ sourceId: z.coerce.number().int().positive().optional().catch(undefined) }),
  beforeLoad: ({ context }) => {
    if (context.session.role === "ADMIN") throw redirect({ to: "/cafeteria-support/schedule" });
  },
  loaderDeps: ({ search }) => ({ sourceId: search.sourceId }),
  loader: ({ context, deps }) => context.queryClient.query(exchangeQueryOptions(deps.sourceId)),
  component: SupportExchangeRoute,
});

function SupportExchangeRoute() {
  const { sourceId } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <MySupportPage
      sourceId={sourceId}
      onSelectSource={(next) => void navigate({ search: next ? { sourceId: next } : {}, resetScroll: false })}
    />
  );
}
