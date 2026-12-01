import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { useEffect, useState } from "react";

import { getErrorMessage } from "@/shared/api";
import { parseIsoDate } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/Button";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";

import { choreBoardQueryOptions, facilityKeys, useCompleteChore } from "./api";
import styles from "./FacilityChoresPage.module.css";

const formatDay = (date: string) => format(parseIsoDate(date), "M월 d일 EEEE", { locale: ko });
const formatShortDay = (date: string) => format(parseIsoDate(date), "M월 d일 (E)", { locale: ko });
const hourMinute = (time: string) => time.slice(0, 5);

const getOpenAt = (date: string, openTime: string) => {
  const [hours = 0, minutes = 0] = openTime.split(":").map(Number);
  const openAt = parseIsoDate(date);
  openAt.setHours(hours, minutes, 0, 0);
  return openAt.getTime();
};

function formatCountdown(milliseconds: number) {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

// Ticks every second only while a chore the viewer is on duty for has not opened yet.
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [active]);
  return now;
}

export function FacilityChoresPage() {
  const { data: board } = useSuspenseQuery(choreBoardQueryOptions);
  const complete = useCompleteChore();
  const queryClient = useQueryClient();
  const waiting = board.workingDay && board.chores.some((chore) => chore.onDuty && !chore.completable);
  const now = useNow(waiting);
  const reachedOpenTime =
    waiting &&
    board.chores.some((chore) => chore.onDuty && !chore.completable && getOpenAt(board.date, chore.openTime) <= now);

  useEffect(() => {
    if (reachedOpenTime) void queryClient.invalidateQueries({ queryKey: facilityKeys.board });
  }, [reachedOpenTime, queryClient]);

  return (
    <div className={styles.page}>
      <PageHeading title="기계실 업무" />
      <p className={styles.lead}>
        출근한 기계실 직원이 업무를 마치면 완료를 눌러주세요. 정한 시각 5분 뒤부터 완료할 때까지 5분마다 그때 출근한
        기계실 직원에게 알림이 가요.
      </p>

      <section className={styles.section} aria-labelledby="today-title">
        <h2 id="today-title">{formatDay(board.date)}</h2>
        {!board.workingDay ? (
          <p className={styles.muted}>오늘은 쉬는 날이라 기계실 업무가 없어요.</p>
        ) : (
          <ul className={styles.chores}>
            {board.chores.map((chore) => {
              const done = chore.completedBy !== null;
              const remaining = getOpenAt(board.date, chore.openTime) - now;
              const pending = complete.isPending && complete.variables === chore.code;
              return (
                <li
                  key={chore.code}
                  className={clsx(styles.chore, done && styles.done, chore.overdue && styles.overdue)}
                >
                  <span className={styles.time}>{hourMinute(chore.dueTime)}</span>
                  <span className={styles.choreText}>
                    <strong>{chore.label}</strong>
                    <span>
                      {done
                        ? `${chore.completedTime ?? ""} · ${chore.completedBy ?? ""} 완료`
                        : chore.overdue
                          ? "아직 완료되지 않았어요"
                          : chore.onDuty && !chore.completable
                            ? `${hourMinute(chore.dueTime)}에 해요 · ${hourMinute(chore.openTime)}부터 완료할 수 있어요`
                            : `${hourMinute(chore.dueTime)}에 해요`}
                    </span>
                  </span>
                  {done && <span className={styles.check} aria-hidden="true" />}
                  {chore.onDuty && !chore.completable && (
                    <Button
                      variant="secondary"
                      className={styles.completeButton}
                      disabled
                      aria-label={`${hourMinute(chore.openTime)}부터 완료할 수 있어요`}
                    >
                      <span className={styles.countdown}>{remaining > 0 ? formatCountdown(remaining) : "0:00"}</span>
                    </Button>
                  )}
                  {chore.completable && (
                    <Button
                      className={styles.completeButton}
                      loading={pending}
                      onClick={() => {
                        complete.mutate(chore.code, {
                          onSuccess: () => notify.success(`${chore.label} 완료를 기록했어요.`),
                          onError: (error) => notify.error(getErrorMessage(error)),
                        });
                      }}
                    >
                      완료
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="history-title">
        <h2 id="history-title">지난 기록</h2>
        <p className={styles.muted}>최근 30일 동안 누가 언제 완료했는지 보여줘요.</p>
        {board.history.length === 0 ? (
          <p className={styles.muted}>아직 기록이 없어요.</p>
        ) : (
          <ul className={styles.history}>
            {board.history.map((day) => (
              <li key={day.date}>
                <span className={styles.historyDate}>{formatShortDay(day.date)}</span>
                <ul className={styles.entries}>
                  {day.entries.map((entry) => (
                    <li key={entry.label} className={clsx(entry.completedBy === null && styles.missed)}>
                      <span>{entry.label}</span>
                      <span>
                        {entry.completedBy === null ? "안 함" : `${entry.completedTime ?? ""} · ${entry.completedBy}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
