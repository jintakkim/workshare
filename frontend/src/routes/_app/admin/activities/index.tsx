import { createFileRoute } from "@tanstack/react-router";

import { ActivitiesPage } from "@/features/admin/ActivitiesPage";
import { activitiesQueryOptions } from "@/features/admin/api";

export const Route = createFileRoute("/_app/admin/activities/")({
  staticData: { title: "활동" },
  loader: ({ context }) => context.queryClient.query(activitiesQueryOptions),
  component: ActivitiesPage,
});
