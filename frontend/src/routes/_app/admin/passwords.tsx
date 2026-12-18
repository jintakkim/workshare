import { createFileRoute } from "@tanstack/react-router";

import { adminEmployeesQueryOptions } from "@/features/admin/api";
import { PasswordResetPage } from "@/features/admin/PasswordResetPage";

export const Route = createFileRoute("/_app/admin/passwords")({
  staticData: { title: "비밀번호 초기화" },
  loader: ({ context }) => context.queryClient.query(adminEmployeesQueryOptions),
  component: PasswordResetPage,
});
