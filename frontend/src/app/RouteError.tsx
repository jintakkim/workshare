import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect } from "react";

import { getErrorMessage } from "@/shared/api";

import styles from "./RouteError.module.css";

const RELOADED_AT_KEY = "workshare:reloaded-for-new-version-at";
const RELOAD_COOLDOWN_MS = 30_000;

// After a deploy the old screen asks for code files that no longer exist; one reload picks up the new version.
function isStaleCode(error: unknown): boolean {
  return (
    error instanceof TypeError && /dynamically imported module|Importing a module script failed/.test(error.message)
  );
}

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const staleCode = isStaleCode(error);

  // Reloads at most once in a while, so a broken deploy cannot trap the page in a reload loop.
  useEffect(() => {
    if (!staleCode) return;
    const lastReload = Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0);
    if (Date.now() - lastReload < RELOAD_COOLDOWN_MS) return;
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
    window.location.reload();
  }, [staleCode]);

  return (
    <div className={styles.error} role="alert">
      <p className={styles.title}>화면을 불러오지 못했어요.</p>
      <p className={styles.detail}>{staleCode ? "새 버전이 나왔어요. 새로고침해 주세요." : getErrorMessage(error)}</p>
      <button
        type="button"
        className={styles.retry}
        onClick={() => {
          if (staleCode) {
            window.location.reload();
            return;
          }
          reset();
          void router.invalidate();
        }}
      >
        다시 시도
      </button>
    </div>
  );
}
