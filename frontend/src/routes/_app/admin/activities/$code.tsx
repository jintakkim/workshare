import { createFileRoute } from "@tanstack/react-router";

import { ActivityPage } from "@/features/admin/ActivitiesPage";
import { activityQueryOptions } from "@/features/admin/api";

export const Route = createFileRoute("/_app/admin/activities/$code")({
  staticData: { title: "활동" },
  loader: ({ context, params }) => context.queryClient.query(activityQueryOptions(params.code)),
  component: ActivityRoute,
});

function ActivityRoute() {
  const { code } = Route.useParams();
  return <ActivityPage code={code} />;
}
