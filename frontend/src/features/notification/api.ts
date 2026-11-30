import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type components } from "@/shared/api";

export type NotificationSetting = components["schemas"]["SettingView"];

export const notificationKeys = {
  settings: ["notification", "settings"] as const,
};

export const notificationSettingsQueryOptions = queryOptions({
  queryKey: notificationKeys.settings,
  queryFn: () => unwrap(api.GET("/api/admin/notifications")),
});

export function useChangeNotificationSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ code, enabled }: { code: string; enabled: boolean }) =>
      unwrap(api.PUT("/api/admin/notifications/{type}", { params: { path: { type: code } }, body: { enabled } })),
    onSuccess: (settings) => {
      queryClient.setQueryData(notificationKeys.settings, settings);
    },
  });
}

export async function getPushPublicKey(): Promise<string> {
  const { publicKey } = await unwrap(api.GET("/api/push-subscriptions/public-key"));
  return publicKey;
}

export async function savePushSubscription(subscription: PushSubscription): Promise<void> {
  const json = subscription.toJSON();
  await unwrap(
    api.POST("/api/push-subscriptions", {
      body: {
        endpoint: json.endpoint ?? subscription.endpoint,
        keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" },
      },
    }),
  );
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  await unwrap(api.DELETE("/api/push-subscriptions", { body: { endpoint } }));
}
