import { createFileRoute } from "@tanstack/react-router";

import { choreBoardQueryOptions } from "@/features/facility/api";
import { FacilityChoresPage } from "@/features/facility/FacilityChoresPage";

export const Route = createFileRoute("/_app/facility-chores")({
  staticData: { title: "기계실 업무" },
  loader: ({ context }) => context.queryClient.query(choreBoardQueryOptions),
  component: FacilityChoresPage,
});
