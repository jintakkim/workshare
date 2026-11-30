import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { holidaysQueryOptions } from "@/features/admin/api";
import { HolidaysPage } from "@/features/admin/HolidaysPage";

export const Route = createFileRoute("/_app/admin/holidays")({
  staticData: { title: "휴일" },
  validateSearch: z.object({ date: z.iso.date().optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ date: search.date }),
  loader: ({ context, deps }) => context.queryClient.query(holidaysQueryOptions(deps.date)),
  component: HolidaysRoute,
});

function HolidaysRoute() {
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <HolidaysPage
      date={date}
      onDateChange={(next) => void navigate({ search: next ? { date: next } : {}, replace: true, resetScroll: false })}
    />
  );
}
