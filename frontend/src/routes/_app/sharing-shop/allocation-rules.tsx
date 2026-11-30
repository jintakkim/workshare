import { createFileRoute } from "@tanstack/react-router";

import { AllocationRulesPage } from "@/features/sharing-shop/AllocationRulesPage";
import { todayQueryOptions } from "@/features/today/today";

export const Route = createFileRoute("/_app/sharing-shop/allocation-rules")({
  staticData: { title: "선정 기준" },
  loader: ({ context }) => context.queryClient.query(todayQueryOptions),
  component: AllocationRulesPage,
});
