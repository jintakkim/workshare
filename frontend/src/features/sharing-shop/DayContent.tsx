import { useQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import type { ReactNode } from "react";

import { getErrorMessage } from "@/shared/api";
import type { IsoDate } from "@/shared/lib/dates";
import { useNow } from "@/shared/lib/useNow";
import { AppLink } from "@/shared/ui/AppLink";
import { Avatar } from "@/shared/ui/Avatar";

import { dayQueryOptions, type Day, type Member } from "./api";
import styles from "./DayContent.module.css";
import { ShiftEditSheet } from "./ShiftEditSheet";

const NORMAL_ATTENDANCE = "정상 출근";

interface DayContentProps {
  date: IsoDate;
  me: number | null;
  resultTime: string;
  canEditShifts?: boolean;
}

export function DayContent({ date, me, resultTime, canEditShifts = false }: DayContentProps) {
  const { data: day, error, isPending, refetch, isRefetching } = useQuery(dayQueryOptions(date));

  if (isPending) return <DaySkeleton />;
  if (error) {
    return (
      <div className={styles.failure}>
        <p className={styles.warning}>{getErrorMessage(error)}</p>
        <button type="button" className={styles.retry} disabled={isRefetching} onClick={() => void refetch()}>
          다시 확인
        </button>
      </div>
    );
  }
  return <DayDetails day={day} me={me} resultTime={resultTime} canEditShifts={canEditShifts} />;
}

interface DayDetailsProps {
  day: Day;
  me: number | null;
  resultTime: string;
  canEditShifts: boolean;
}

function DayDetails({ day, me, resultTime, canEditShifts }: DayDetailsProps) {
  if (day.phase === "OFF") {
    return (
      <State>
        <span className={styles.moon} aria-hidden="true">
          ☾
        </span>
        <strong className={styles.stateTitle}>쉬는 날이에요</strong>
        <p className={styles.stateSub}>{day.offReason}</p>
      </State>
    );
  }
  if (day.participants.length === 0 && day.leaves.length === 0 && day.excluded.length === 0) {
    return (
      <State>
        <strong className={styles.stateTitle}>나눔가게 인원이 등록되지 않았습니다.</strong>
      </State>
    );
  }

  return (
    <>
      {day.phase === "MISSING" && (
        <State>
          <strong className={styles.stateTitle}>저장된 배정 기록이 없어요.</strong>
        </State>
      )}
      {day.phase === "WAITING" && (
        <State>
          <span className={styles.stateLabel}>배정 결과 공개까지</span>
          <Countdown day={day} />
          <p className={styles.stateSub}>{resultTime}에 오전·오후 담당이 공개돼요.</p>
        </State>
      )}
      {day.phase === "PREPARING" && (
        <State>
          <strong className={styles.stateTitle}>결과를 확인하는 중</strong>
          <p className={styles.stateSub}>준비되면 바로 보여드릴게요.</p>
        </State>
      )}
      <div className={styles.rosters}>
        {day.phase === "READY" ? (
          <>
            <Roster title="오전" people={day.morning} me={me} />
            <Roster title="오후" people={day.evening} me={me} />
          </>
        ) : (
          <Roster
            title="참여 예정"
            people={day.participants}
            me={me}
            note={`오전 ${day.morningSlots}명 · 오후 ${day.eveningSlots}명 배정 예정`}
          />
        )}
        {day.leaves.length > 0 && <Roster title="휴가" people={day.leaves} me={me} />}
        {day.excluded.length > 0 && <Roster title="다른 업무로 제외" people={day.excluded} me={me} />}
      </div>
      {canEditShifts && day.phase === "READY" && day.date === day.today && (
        <div className={styles.actions}>
          <ShiftEditSheet date={day.date} />
        </div>
      )}
    </>
  );
}

function State({ children }: { children: ReactNode }) {
  return <section className={styles.state}>{children}</section>;
}

function Countdown({ day }: { day: Day }) {
  const now = useNow();
  let seconds = Math.max(0, Math.ceil((Date.parse(day.refreshAt) - (now + day.clockOffset)) / 1000));
  const wholeDays = Math.floor(seconds / 86_400);
  seconds %= 86_400;
  const clock = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
  return (
    <strong className={styles.countdown} role="timer">
      {wholeDays > 0 && `${wholeDays}일 `}
      {clock}
    </strong>
  );
}

interface RosterProps {
  title: string;
  people: Member[];
  me: number | null;
  note?: string;
}

function Roster({ title, people, me, note }: RosterProps) {
  return (
    <section className={styles.roster} aria-label={title}>
      <div className={styles.rosterHeading}>
        <h3>
          {title}
          <span className={styles.rosterCount}>{people.length}명</span>
        </h3>
        {note && <span className={styles.rosterNote}>{note}</span>}
      </div>
      <ul className={styles.members}>
        {people.length === 0 && <li className={styles.empty}>해당 직원이 없어요.</li>}
        {people.map((person) => {
          const isMe = person.id === me;
          return (
            <li key={person.id}>
              <AppLink className={clsx(styles.member, isMe && styles.isMe)} href={`/employees/${person.id}`}>
                <Avatar employeeId={person.id} name={person.name} photoVersion={person.photoVersion} />
                <span className={styles.memberName}>
                  {person.name}
                  {isMe && <span className={styles.meTag}>나</span>}
                </span>
                {person.attendance !== NORMAL_ATTENDANCE && (
                  <span className={styles.memberNote}>{person.attendance}</span>
                )}
              </AppLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// While a day is still on its way, a quiet outline of the list holds its place.
function DaySkeleton() {
  return (
    <div className={styles.skeleton} role="status" aria-label="불러오는 중">
      {[0, 1].map((group) => (
        <div key={group} className={styles.skeletonGroup}>
          <span className={clsx(styles.bar, styles.barTitle)} />
          {[0, 1].map((row) => (
            <div key={row} className={styles.skeletonRow}>
              <span className={clsx(styles.bar, styles.barAvatar)} />
              <span className={clsx(styles.bar, styles.barName)} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
