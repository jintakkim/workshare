import { keepPreviousData, useQueries } from "@tanstack/react-query";
import { useGesture } from "@use-gesture/react";
import { clsx } from "clsx";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { useRef, useState } from "react";

import { parseIsoDate, shiftIsoDate, type IsoDate } from "@/shared/lib/dates";
import { AppLink } from "@/shared/ui/AppLink";
import { Avatar } from "@/shared/ui/Avatar";
import { PageHeading } from "@/shared/ui/PageHeading";

import { supportScheduleQueryOptions } from "./api";
import styles from "./SupportSchedulePage.module.css";
import { getPageDays, getPageMonths, getWeekStart, WEEKS_PER_PAGE } from "./week";

const SWIPE_DISTANCE = 60;
interface SupportSchedulePageProps {
  today: IsoDate;
  weekStart: IsoDate;
  me: number | null;
  onWeekChange: (weekStart: IsoDate | undefined) => void;
}

export function SupportSchedulePage({ today, weekStart, me, onWeekChange }: SupportSchedulePageProps) {
  const months = useQueries({
    queries: getPageMonths(weekStart).map((month) => ({
      ...supportScheduleQueryOptions(month),
      placeholderData: keepPreviousData,
    })),
  });
  const peopleByDate = new Map(
    months
      .flatMap((result) => result.data?.weeks.flatMap((week) => week.days) ?? [])
      .map((day) => [day.date, day.people]),
  );
  const holidayNames = new Map(
    months.flatMap((result) => result.data?.holidays ?? []).map((holiday) => [holiday.date, holiday.name]),
  );
  const loading = months.some((result) => result.isPlaceholderData || result.isPending);
  const thisWeek = getWeekStart(today);
  const days = getPageDays(weekStart);

  const [turn, setTurn] = useState<{ key: number; direction: "next" | "prev" }>({ key: 0, direction: "next" });
  const contentRef = useRef<HTMLDivElement>(null);
  const moveWeek = (step: 1 | -1) => {
    setTurn((current) => ({ key: current.key + 1, direction: step > 0 ? "next" : "prev" }));
    const next = shiftIsoDate(weekStart, step * 7 * WEEKS_PER_PAGE);
    onWeekChange(next === thisWeek ? undefined : next);
  };
  const follow = (offset: number) => {
    const content = contentRef.current;
    if (!content) return;
    content.style.transform = offset === 0 ? "" : `translateX(${offset}px)`;
    content.style.opacity = offset === 0 ? "" : String(Math.max(0.3, 1 - Math.abs(offset) / 400));
  };
  // Dragging the week sideways turns to the next or previous week, like the sharing shop's days.
  const bind = useGesture(
    {
      onDrag: ({ movement: [dx], last, tap }) => {
        if (tap) return;
        if (!last) {
          follow(dx);
          return;
        }
        follow(0);
        if (Math.abs(dx) > SWIPE_DISTANCE) moveWeek(dx < 0 ? 1 : -1);
      },
    },
    { drag: { axis: "x", filterTaps: true, pointer: { capture: false } } },
  );

  return (
    <div className={styles.page}>
      <PageHeading title="식당지원" section="식당지원표">
        <div className={styles.weekRow}>
          <button
            type="button"
            className={styles.arrow}
            aria-label="이전 2주"
            onClick={() => {
              moveWeek(-1);
            }}
          >
            ‹
          </button>
          <h2 className={styles.weekTitle} aria-live="polite">
            {format(parseIsoDate(days[0] ?? weekStart), "M월 d일")} –{" "}
            {format(parseIsoDate(days.at(-1) ?? weekStart), "M월 d일")}
          </h2>
          <button
            type="button"
            className={styles.arrow}
            aria-label="다음 2주"
            onClick={() => {
              moveWeek(1);
            }}
          >
            ›
          </button>
          {weekStart !== thisWeek && (
            <button
              type="button"
              className={styles.thisWeek}
              onClick={() => {
                setTurn((current) => ({ key: current.key + 1, direction: weekStart < thisWeek ? "next" : "prev" }));
                onWeekChange(undefined);
              }}
            >
              이번 주
            </button>
          )}
        </div>
      </PageHeading>
      <div
        {...bind()}
        ref={contentRef}
        key={turn.key}
        className={clsx(styles.week, turn.key > 0 && styles.entering, loading && styles.loading)}
        data-direction={turn.direction}
        aria-busy={loading}
      >
        {days.map((date) => {
          const people = peopleByDate.get(date) ?? [];
          const holidayName = holidayNames.get(date);
          const isToday = date === today;
          return (
            <section
              key={date}
              className={clsx(
                styles.day,
                isToday && styles.isToday,
                date < today && styles.isPast,
                parseIsoDate(date).getDay() === 1 && styles.weekStart,
              )}
              aria-label={format(parseIsoDate(date), "M월 d일 EEEE", { locale: ko })}
            >
              <div className={styles.date}>
                <span className={styles.weekday}>{format(parseIsoDate(date), "E", { locale: ko })}</span>
                <span className={styles.number}>{parseIsoDate(date).getDate()}</span>
              </div>
              {holidayName !== undefined ? (
                <p className={styles.empty}>{holidayName ? `쉬는 날 · ${holidayName}` : "쉬는 날"}</p>
              ) : people.length === 0 ? (
                <p className={styles.empty}>담당자가 없어요</p>
              ) : (
                <ul className={styles.people}>
                  {people.map((person) => (
                    <li key={person.employeeId}>
                      <AppLink className={styles.person} href={`/employees/${person.employeeId}`}>
                        <Avatar
                          employeeId={person.employeeId}
                          name={person.name}
                          photoVersion={person.photoVersion}
                          className={styles.avatar}
                        />
                        <span className={styles.name}>{person.name}</span>
                        {person.employeeId === me && <span className={styles.meTag}>나</span>}
                      </AppLink>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {me !== null && (
        <AppLink className={styles.mineLink} href="/cafeteria-support">
          내 식당지원 일정 보기 →
        </AppLink>
      )}
    </div>
  );
}
