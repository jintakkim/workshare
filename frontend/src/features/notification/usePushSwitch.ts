import { useCallback, useEffect, useState } from "react";

import { getPushPublicKey, removePushSubscription, savePushSubscription } from "./api";

const BLOCKED = "알림이 막혀 있어요. 휴대폰이나 브라우저 설정에서 장복인간 알림을 허용한 뒤 다시 켜주세요.";

export type PushState =
  | { kind: "checking" }
  | { kind: "unavailable"; message: string }
  | { kind: "ready"; subscribed: boolean; busy: boolean; message?: string };

function detectUnavailable(): string | undefined {
  const agent = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(agent) || (agent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  // iPhone browsers receive notifications only in the home screen app, so a switch there would never work.
  if (ios && !standalone) {
    return '아이폰에서는 홈 화면에 추가한 장복인간 앱에서만 알림을 받을 수 있어요. 메뉴의 "홈 화면에 추가"로 추가한 뒤, 홈 화면 아이콘으로 열어 켜주세요.';
  }
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return "이 브라우저는 알림을 지원하지 않아요.";
  }
  return undefined;
}

function decodeKey(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

async function getRegistration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

// Each device turns notifications on for itself: the browser makes a push subscription and the server keeps it.
export function usePushSwitch() {
  const [state, setState] = useState<PushState>(() => {
    const unavailable = detectUnavailable();
    return unavailable ? { kind: "unavailable", message: unavailable } : { kind: "checking" };
  });
  const supported = state.kind !== "unavailable";

  useEffect(() => {
    if (!supported) return;
    const run = { cancelled: false };
    // An existing subscription is sent again, so the server keeps it even if the browser rotated it.
    void (async () => {
      let next: PushState;
      try {
        const registration = await getRegistration();
        const subscription = await registration.pushManager.getSubscription();
        if (subscription && Notification.permission === "granted") {
          await savePushSubscription(subscription);
          next = { kind: "ready", subscribed: true, busy: false };
        } else {
          next = {
            kind: "ready",
            subscribed: false,
            busy: false,
            message: Notification.permission === "denied" ? BLOCKED : undefined,
          };
        }
      } catch {
        next = { kind: "ready", subscribed: false, busy: false };
      }
      if (!run.cancelled) setState(next);
    })();
    return () => {
      run.cancelled = true;
    };
  }, [supported]);

  const toggle = useCallback(async () => {
    if (state.kind !== "ready" || state.busy) return;
    const wasSubscribed = state.subscribed;
    setState({ kind: "ready", subscribed: wasSubscribed, busy: true });
    try {
      const registration = await getRegistration();
      if (wasSubscribed) {
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await removePushSubscription(subscription.endpoint);
          await subscription.unsubscribe();
        }
        setState({ kind: "ready", subscribed: false, busy: false });
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState({ kind: "ready", subscribed: false, busy: false, message: BLOCKED });
        return;
      }
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeKey(await getPushPublicKey()),
      });
      await savePushSubscription(subscription);
      setState({ kind: "ready", subscribed: true, busy: false });
    } catch {
      setState({
        kind: "ready",
        subscribed: wasSubscribed,
        busy: false,
        message: "알림 설정을 바꾸지 못했어요. 잠시 뒤 다시 시도해주세요.",
      });
    }
  }, [state]);

  return { state, toggle };
}
