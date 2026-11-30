import { useSuspenseQuery } from "@tanstack/react-query";

import { getErrorMessage } from "@/shared/api";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";
import { Switch } from "@/shared/ui/Switch";

import { notificationSettingsQueryOptions, useChangeNotificationSetting } from "./api";
import styles from "./Notification.module.css";

export function NotificationSettingsPage() {
  const { data: settings } = useSuspenseQuery(notificationSettingsQueryOptions);
  const change = useChangeNotificationSetting();

  return (
    <div className={styles.page}>
      <PageHeading title="알림" />
      <p className={styles.lead}>
        업무별로 휴대폰 알림을 켜거나 끌 수 있어요. 직원이 내 프로필의 알림 받기에서 그 기기 알림을 켜야 알림이 가요.
      </p>
      <ul className={styles.settings}>
        {settings.map((setting) => {
          const pending = change.isPending && change.variables.code === setting.code;
          const enabled = pending ? change.variables.enabled : setting.enabled;
          return (
            <li key={setting.code} className={styles.row}>
              <div className={styles.rowText}>
                <strong>{setting.label}</strong>
                <span>{setting.description}</span>
              </div>
              <Switch
                checked={enabled}
                label={`${setting.label} 알림`}
                disabled={pending}
                onChange={() => {
                  change.mutate(
                    { code: setting.code, enabled: !setting.enabled },
                    {
                      onSuccess: () =>
                        notify.success(`${setting.label} 알림을 ${setting.enabled ? "껐어요." : "켰어요."}`),
                      onError: (error) => notify.error(getErrorMessage(error)),
                    },
                  );
                }}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
