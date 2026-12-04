import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";

import { SharingShopPage } from "@/features/sharing-shop/SharingShopPage";
import { todayQueryOptions } from "@/features/today/today";
import type { IsoDate } from "@/shared/lib/dates";

import { sharingShopSearchSchema } from "../sharing-shop/index";

export const Route = createFileRoute("/_app/admin/sharing-shop")({
  staticData: { title: "나눔가게" },
  validateSearch: sharingShopSearchSchema,
  loader: ({ context }) => context.queryClient.query(todayQueryOptions),
  component: AdminSharingShopRoute,
});

function AdminSharingShopRoute() {
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  const handleDateChange = useCallback(
    (next: IsoDate, isToday: boolean) => {
      void navigate({ search: isToday ? {} : { date: next }, replace: true });
    },
    [navigate],
  );
  return <SharingShopPage me={null} initialDate={date} onDateChange={handleDateChange} canEditShifts />;
}
