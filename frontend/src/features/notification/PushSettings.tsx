import { Switch } from "@/shared/ui/Switch";

import styles from "./Notification.module.css";
import { usePushSwitch } from "./usePushSwitch";

// On my own profile: this device's notifications, switched on and off here.
export function PushSettings() {
  const { state, toggle } = usePushSwitch();

  return (
    <section className={styles.section} aria-labelledby="push-title">
      <h2 id="push-title">알림 받기</h2>
      <p className={styles.lead}>
        나눔가게·식당지원 배정, 교환 요청, 기계실 업무 같은 알림을 이 기기로 받아요. 기기마다 따로 켜야 해요.
      </p>
      {state.kind === "unavailable" ? (
        <p className={styles.notice}>{state.message}</p>
      ) : (
        <div className={styles.row}>
          <div className={styles.rowText}>
            <strong>이 기기에서 알림 받기</strong>
            <span aria-live="polite">
              {state.kind === "checking"
                ? "알림 상태를 확인하고 있어요."
                : state.busy
                  ? state.subscribed
                    ? "알림을 끄고 있어요."
                    : "알림을 켜고 있어요."
                  : (state.message ??
                    (state.subscribed ? "이 기기로 알림이 와요." : "지금은 이 기기로 알림이 오지 않아요."))}
            </span>
          </div>
          <Switch
            checked={state.kind === "ready" && state.subscribed}
            label="이 기기에서 알림 받기"
            disabled={state.kind !== "ready" || state.busy}
            onChange={() => void toggle()}
          />
        </div>
      )}
    </section>
  );
}
