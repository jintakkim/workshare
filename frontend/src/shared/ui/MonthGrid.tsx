import { clsx } from "clsx";
import type { ReactNode } from "react";

import { formatDayLabel, parseIsoDate } from "@/shared/lib/dates";

import styles from "./MonthGrid.module.css";

export interface MonthGridDay {
  date: string;
  inMonth: boolean;
  today: boolean;
  selected: boolean;
  off: boolean;
}

interface MonthGridProps<T extends MonthGridDay> {
  month: string;
  days: T[];
  label: string;
  onPrevious: () => void;
  onToday: () => void;
  onNext: () => void;
  onSelect: (date: string) => void;
  // A short mark under the day number, such as "2명" or "연차".
  renderMark?: (day: T) => ReactNode;
  describe?: (day: T) => string;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

// A month at a glance with previous/next and a selected day, shared by the team, leave and holiday calendars.
export function MonthGrid<T extends MonthGridDay>({
  month,
  days,
  label,
  onPrevious,
  onToday,
  onNext,
  onSelect,
  renderMark,
  describe,
}: MonthGridProps<T>) {
  return (
    <div className={styles.calendar} aria-label={label} role="group">
      <div className={styles.heading}>
        <h2>{month.replace(/^(\d+)-0?(\d+)$/, "$1년 $2월")}</h2>
        <nav className={styles.nav} aria-label="월 이동">
          <button type="button" aria-label="이전 달" onClick={onPrevious}>
            ‹
          </button>
          <button type="button" className={styles.today} onClick={onToday}>
            오늘
          </button>
          <button type="button" aria-label="다음 달" onClick={onNext}>
            ›
          </button>
        </nav>
      </div>
      <div className={styles.weekdays} aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className={styles.grid}>
        {days.map((day) => (
          <button
            key={day.date}
            type="button"
            className={clsx(
              styles.day,
              !day.inMonth && styles.outside,
              day.off && styles.off,
              day.today && styles.isToday,
              day.selected && styles.selected,
            )}
            aria-label={`${formatDayLabel(day.date)}${describe ? ` · ${describe(day)}` : ""}`}
            aria-current={day.selected ? "date" : undefined}
            onClick={() => {
              onSelect(day.date);
            }}
          >
            <span className={styles.number}>{parseIsoDate(day.date).getDate()}</span>
            {renderMark?.(day)}
          </button>
        ))}
      </div>
    </div>
  );
}
