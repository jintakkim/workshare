import { useEffect, useRef } from "react";

import styles from "./Calendar.module.css";
import { DayCellButton, type CalendarCell, type DayMark } from "./DayCellButton";

export interface CalendarMonth<Cell extends CalendarCell> {
  month: string;
  leadingBlanks: number;
  cells: Cell[];
}

interface MonthViewProps<Cell extends CalendarCell> {
  months: CalendarMonth<Cell>[];
  currentYear: number;
  returnTo: string | undefined;
  getMark: (cell: Cell) => DayMark | undefined;
  onOpen: (date: string) => void;
}

function formatMonthTitle(month: string, currentYear: number): string {
  const [year, value] = month.split("-").map(Number);
  return year === currentYear ? `${value}월` : `${year}년 ${value}월`;
}

export function MonthView<Cell extends CalendarCell>({
  months,
  currentYear,
  returnTo,
  getMark,
  onOpen,
}: MonthViewProps<Cell>) {
  const rootRef = useRef<HTMLDivElement>(null);

  // The calendar opens on today (or the month just left): the month title if the day is early in the month,
  // otherwise the day's row with one row above it.
  // It runs a frame after mount, once the router has finished its own scroll restoration.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      scrollToDay(rootRef.current, returnTo);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [returnTo]);

  return (
    <div ref={rootRef}>
      {months.map((month) => (
        <section
          key={month.month}
          className={styles.month}
          data-month={month.month}
          aria-label={formatMonthTitle(month.month, currentYear)}
        >
          <h2 className={styles.monthTitle}>{formatMonthTitle(month.month, currentYear)}</h2>
          <div className={styles.grid}>
            {Array.from({ length: month.leadingBlanks }, (_, index) => (
              <span key={`blank-${index}`} aria-hidden="true" />
            ))}
            {month.cells.map((cell) => (
              <div
                key={cell.date}
                data-date={cell.date}
                data-today={cell.today ? "" : undefined}
                className={styles.cellSlot}
              >
                <DayCellButton cell={cell} mark={getMark(cell)} onOpen={onOpen} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function scrollToDay(root: HTMLElement | null, date: string | undefined) {
  if (!root) return;
  const target = root.querySelector<HTMLElement>(date ? `[data-date="${date}"]` : "[data-today]");
  const sticky = document.querySelector<HTMLElement>("[data-calendar-sticky]")?.offsetHeight ?? 0;
  if (!target) return;
  const month = target.closest<HTMLElement>("[data-month]");
  const monthTop = (month?.getBoundingClientRect().top ?? 0) + window.scrollY - sticky;
  const rowTop = target.getBoundingClientRect().top + window.scrollY - sticky - target.offsetHeight - 12;
  window.scrollTo({ top: Math.max(0, monthTop, rowTop) });
}
