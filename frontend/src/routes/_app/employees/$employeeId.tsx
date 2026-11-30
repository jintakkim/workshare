import { createFileRoute, notFound } from "@tanstack/react-router";

import { messagesQueryOptions, profileQueryOptions } from "@/features/employee/api";
import { ProfilePage } from "@/features/employee/ProfilePage";

export const Route = createFileRoute("/_app/employees/$employeeId")({
  staticData: { title: "프로필" },
  params: {
    parse: ({ employeeId }) => {
      const id = Number(employeeId);
      if (!Number.isInteger(id) || id <= 0) throw notFound();
      return { employeeId: id };
    },
    stringify: ({ employeeId }) => ({ employeeId: String(employeeId) }),
  },
  loader: async ({ context, params }) => {
    context.queryClient.query(messagesQueryOptions(params.employeeId)).catch(() => undefined);
    await context.queryClient.query(profileQueryOptions(params.employeeId));
  },
  component: ProfileRoute,
});

function ProfileRoute() {
  const { employeeId } = Route.useParams();
  return <ProfilePage employeeId={employeeId} />;
}
