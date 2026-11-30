import { createFileRoute } from "@tanstack/react-router";

import { notificationSettingsQueryOptions } from "@/features/notification/api";
import { NotificationSettingsPage } from "@/features/notification/NotificationSettingsPage";

export const Route = createFileRoute("/_app/admin/notifications")({
  staticData: { title: "알림" },
  loader: ({ context }) => context.queryClient.query(notificationSettingsQueryOptions),
  component: NotificationSettingsPage,
});
