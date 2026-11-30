import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { payQueryOptions } from "@/features/pay/api";
import { PayPage } from "@/features/pay/PayPage";

export const Route = createFileRoute("/_app/pay")({
  staticData: { title: "내 월급 조회" },
  validateSearch: z.object({
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional()
      .catch(undefined),
  }),
  beforeLoad: ({ context }) => {
    if (context.session.role === "ADMIN") throw redirect({ to: "/sharing-shop" });
  },
  loaderDeps: ({ search }) => ({ month: search.month }),
  loader: ({ context, deps }) => context.queryClient.query(payQueryOptions(deps.month)),
  component: PayRoute,
});

function PayRoute() {
  const { month } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <PayPage
      month={month}
      onMonthChange={(next) => void navigate({ search: next ? { month: next } : {}, replace: true })}
    />
  );
}
