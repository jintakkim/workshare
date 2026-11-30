import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";

import { LoginPage } from "@/features/session/LoginPage";
import { getHomePath, sessionQueryOptions } from "@/features/session/session";
import { notify } from "@/shared/ui/notify";

// Spring's logout lands on "/login?logout" with no value, which the router reads as an empty string.
const loginSearchSchema = z.object({
  logout: z
    .union([z.boolean(), z.literal("")])
    .optional()
    .catch(undefined),
});

export const Route = createFileRoute("/login")({
  staticData: { title: "로그인" },
  validateSearch: loginSearchSchema,
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.query(sessionQueryOptions);
    if (session) throw redirect({ to: getHomePath(session), replace: true });
  },
  component: LoginRoute,
});

function LoginRoute() {
  const { logout } = Route.useSearch();
  const navigate = Route.useNavigate();

  // A refresh should not raise the same message again, so the flag leaves the address once shown.
  useEffect(() => {
    if (logout === undefined || logout === false) return;
    notify.success("로그아웃했어요.");
    void navigate({ search: {}, replace: true });
  }, [logout, navigate]);

  return <LoginPage />;
}
