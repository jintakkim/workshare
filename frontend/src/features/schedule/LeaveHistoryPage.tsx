import { useSuspenseQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

import { getLeaveLabel, isPartialDay, type Attendance } from "@/shared/lib/attendance";
import { parseIsoDate } from "@/shared/lib/dates";
import { PageHeading } from "@/shared/ui/PageHeading";

import { leaveHistoryQueryOptions, type LeaveHistory } from "./api";
import styles from "./LeaveHistoryPage.module.css";

type Entry = LeaveHistory["entries"][number];

function countOf(history: LeaveHistory, attendance: Attendance): number {
  return history.counts.find((count) => count.attendance === attendance)?.days ?? 0;
}

export function LeaveHistoryPage() {
  const { data: history } = useSuspenseQuery(leaveHistoryQueryOptions);
  const upcoming = history.entries.filter((entry) => entry.upcoming);
  const past = history.entries.filter((entry) => !entry.upcoming);

  return (
    <div className={styles.page}>
      <PageHeading title="내 일정" section="휴가 사용 내역" />
      <section className={styles.summary} aria-label="종류별 사용">
        <dl className={styles.stats}>
          {history.allowances.map((allowance) => (
            <div key={allowance.label} className={clsx(allowance.exceeded && styles.over)}>
              <dt>{allowance.label}</dt>
              <dd>
                {allowance.usedDays.toLocaleString("ko-KR", { maximumFractionDigits: 3 })}
                <span>/ {allowance.limitDays}일</span>
              </dd>
            </div>
          ))}
          <div>
            <dt>특별휴가</dt>
            <dd>
              {countOf(history, "SPECIAL_LEAVE")}
              <span>일</span>
            </dd>
          </div>
        </dl>
        <p className={styles.hint}>
          연가는 소집일부터 1년 단위로 지금 연차 것만 세요. 반차는 0.5일, 시간으로 쓴 연차·병가는 8시간을 1일로 쳐요.
          병가는 복무 기간 전체로 세요. 앞으로 잡아 둔 휴가도 포함하고, 한도를 넘으면 빨간색으로 보여요.
        </p>
      </section>
      {history.entries.length === 0 ? (
        <p className={styles.empty}>아직 사용한 휴가가 없어요.</p>
      ) : (
        <>
          {upcoming.length > 0 && <EntryList title="예정" entries={upcoming} />}
          {past.length > 0 && <EntryList title="지난 휴가" entries={past} />}
        </>
      )}
    </div>
  );
}

function EntryList({ title, entries }: { title: string; entries: Entry[] }) {
  return (
    <section className={styles.group} aria-label={title}>
      <h2>
        {title}
        <span>{entries.length}</span>
      </h2>
      <ul className={styles.entries}>
        {entries.map((entry) => (
          <li key={entry.date}>
            <span className={styles.date}>{format(parseIsoDate(entry.date), "M월 d일 (E)", { locale: ko })}</span>
            <span className={styles.year}>{format(parseIsoDate(entry.date), "yyyy")}</span>
            <span className={clsx(styles.kind, isPartialDay(entry.attendance, entry) && styles.half)}>
              {getLeaveLabel(entry.attendance, entry)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
