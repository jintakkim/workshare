import { createFileRoute, redirect } from "@tanstack/react-router";

import { timePreferenceQueryOptions } from "@/features/sharing-shop/api";
import { TimePreferencePage } from "@/features/sharing-shop/TimePreferencePage";

export const Route = createFileRoute("/_app/sharing-shop/time-preference")({
  staticData: { title: "선호 시간대" },
  beforeLoad: ({ context }) => {
    if (context.session.role === "ADMIN" || !context.session.sharingShopMember) throw redirect({ to: "/sharing-shop" });
  },
  loader: ({ context }) => context.queryClient.query(timePreferenceQueryOptions),
  component: TimePreferencePage,
});
