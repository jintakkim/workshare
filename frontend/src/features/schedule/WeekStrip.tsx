import { useGesture } from "@use-gesture/react";
import { clsx } from "clsx";
import { useState } from "react";

import { parseIsoDate, shiftIsoDate } from "@/shared/lib/dates";

import styles from "./Calendar.module.css";
import { DayCellButton, type CalendarCell, type DayMark } from "./DayCellButton";

const SWIPE_DISTANCE = 50;

interface WeekStripProps<Cell extends CalendarCell> {
  date: string;
  cellsByDate: Map<string, Cell>;
  getMark: (cell: Cell) => DayMark | undefined;
  onOpen: (date: string) => void;
  onClose: () => void;
}

// The top of an opened day: the way back to the month, and the week around the day to step through.
export function WeekStrip<Cell extends CalendarCell>({
  date,
  cellsByDate,
  getMark,
  onOpen,
  onClose,
}: WeekStripProps<Cell>) {
  const [turn, setTurn] = useState<{ key: number; direction: "next" | "prev" }>({ key: 0, direction: "next" });
  const weekStart = shiftIsoDate(date, -parseIsoDate(date).getDay());
  const week = Array.from({ length: 7 }, (_, offset) => shiftIsoDate(weekStart, offset));

  // Swiping the week row sideways moves a whole week, like the iPhone calendar.
  const moveWeek = (step: 1 | -1) => {
    const target = shiftIsoDate(date, step * 7);
    const dates = [...cellsByDate.keys()];
    const next = cellsByDate.has(target)
      ? target
      : step > 0
        ? dates.find((candidate) => candidate >= target)
        : dates.findLast((candidate) => candidate <= target);
    if (!next || next === date) return;
    setTurn((current) => ({ key: current.key + 1, direction: step > 0 ? "next" : "prev" }));
    onOpen(next);
  };
  const bindWeek = useGesture(
    {
      onDragEnd: ({ movement: [dx] }) => {
        if (Math.abs(dx) >= SWIPE_DISTANCE) moveWeek(dx < 0 ? 1 : -1);
      },
    },
    { drag: { axis: "x", filterTaps: true } },
  );

  return (
    <>
      <button type="button" className={styles.back} onClick={onClose}>
        <span className={styles.backArrow} aria-hidden="true" />
        {parseIsoDate(date).getMonth() + 1}월
      </button>
      <Weekdays />
      <div
        {...bindWeek()}
        key={turn.key}
        className={clsx(styles.week, turn.key > 0 && styles.turning)}
        data-direction={turn.direction}
      >
        {week.map((weekDate) => {
          const day = cellsByDate.get(weekDate);
          if (!day) {
            return (
              <button key={weekDate} type="button" className={clsx(styles.day, styles.outside)} disabled>
                <span className={styles.number}>{parseIsoDate(weekDate).getDate()}</span>
              </button>
            );
          }
          return (
            <DayCellButton key={weekDate} cell={day} mark={getMark(day)} selected={weekDate === date} onOpen={onOpen} />
          );
        })}
      </div>
    </>
  );
}

export function Weekdays({ className }: { className?: string }) {
  return (
    <div className={clsx(styles.weekdays, className)} aria-hidden="true">
      {["일", "월", "화", "수", "목", "금", "토"].map((day) => (
        <span key={day}>{day}</span>
      ))}
    </div>
  );
}
