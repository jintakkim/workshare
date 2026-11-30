import { useLayoutEffect, useMemo, useState, type ReactNode } from "react";

import { parseIsoDate } from "@/shared/lib/dates";
import { PageHeading } from "@/shared/ui/PageHeading";

import styles from "./Calendar.module.css";
import type { CalendarCell, DayMark } from "./DayCellButton";
import { MonthView, type CalendarMonth } from "./MonthView";
import { Weekdays } from "./WeekStrip";

export interface OpenedDay<Cell extends CalendarCell> {
  cell: Cell;
  cellsByDate: Map<string, Cell>;
  onOpen: (date: string) => void;
  onClose: () => void;
}

interface CalendarFrameProps<Cell extends CalendarCell> {
  title: string;
  section?: string;
  months: CalendarMonth<Cell>[];
  openDate: string | undefined;
  onOpenDate: (date: string | undefined) => void;
  getMark: (cell: Cell) => DayMark | undefined;
  renderDay: (day: OpenedDay<Cell>) => ReactNode;
}

// The scrolling months and the opened day work the same on every calendar; only the day marks and what an
// opened day shows differ.
export function CalendarFrame<Cell extends CalendarCell>({
  title,
  section,
  months,
  openDate,
  onOpenDate,
  getMark,
  renderDay,
}: CalendarFrameProps<Cell>) {
  const cellsByDate = useMemo(
    () => new Map(months.flatMap((month) => month.cells).map((cell) => [cell.date, cell])),
    [months],
  );
  const todayCell = useMemo(() => [...cellsByDate.values()].find((cell) => cell.today), [cellsByDate]);
  const opened = openDate === undefined ? undefined : cellsByDate.get(openDate);
  // Coming back from a day lands on that day's month rather than jumping to today.
  const [returnTo, setReturnTo] = useState<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (opened) window.scrollTo({ top: 0 });
  }, [opened]);

  return (
    <div className={styles.calendar}>
      <div className={styles.sticky} data-calendar-sticky>
        <PageHeading title={title} section={section} />
        {!opened && <Weekdays className={styles.stickyWeekdays} />}
      </div>
      {opened ? (
        renderDay({
          cell: opened,
          cellsByDate,
          onOpen: onOpenDate,
          onClose: () => {
            setReturnTo(opened.date);
            onOpenDate(undefined);
          },
        })
      ) : (
        <MonthView
          months={months}
          currentYear={todayCell ? parseIsoDate(todayCell.date).getFullYear() : new Date().getFullYear()}
          returnTo={returnTo}
          getMark={getMark}
          onOpen={onOpenDate}
        />
      )}
    </div>
  );
}
