import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";
import { z } from "zod";

import { SharingShopPage } from "@/features/sharing-shop/SharingShopPage";
import { todayQueryOptions } from "@/features/today/today";
import type { IsoDate } from "@/shared/lib/dates";

export const sharingShopSearchSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
});

export const Route = createFileRoute("/_app/sharing-shop/")({
  staticData: { title: "나눔가게" },
  validateSearch: sharingShopSearchSchema,
  loader: ({ context }) => context.queryClient.query(todayQueryOptions),
  component: SharingShopRoute,
});

function SharingShopRoute() {
  const { session } = Route.useRouteContext();
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  // The address keeps the day being looked at, so a refresh or a shared link opens the same day.
  const handleDateChange = useCallback(
    (next: IsoDate, isToday: boolean) => {
      void navigate({ search: isToday ? {} : { date: next }, replace: true });
    },
    [navigate],
  );
  return <SharingShopPage me={session.employeeId} initialDate={date} onDateChange={handleDateChange} />;
}
