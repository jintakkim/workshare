import { createFileRoute, redirect } from "@tanstack/react-router";

import { leaveHistoryQueryOptions } from "@/features/schedule/api";
import { LeaveHistoryPage } from "@/features/schedule/LeaveHistoryPage";

export const Route = createFileRoute("/_app/leave/history")({
  staticData: { title: "휴가 사용 내역" },
  beforeLoad: ({ context }) => {
    if (context.session.role === "ADMIN") throw redirect({ to: "/admin/leave" });
  },
  loader: ({ context }) => context.queryClient.query(leaveHistoryQueryOptions),
  component: LeaveHistoryPage,
});
