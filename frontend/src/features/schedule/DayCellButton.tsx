import { clsx } from "clsx";

import { formatDayLabel, parseIsoDate } from "@/shared/lib/dates";

import styles from "./Calendar.module.css";

export interface CalendarCell {
  date: string;
  today: boolean;
  off: boolean;
}

// The small word under a day's number: my own leave on my calendar, the number of people away on the team's.
export interface DayMark {
  text: string;
  description?: string;
  half?: boolean;
}

interface DayCellButtonProps {
  cell: CalendarCell;
  mark: DayMark | undefined;
  selected?: boolean;
  onOpen: (date: string) => void;
}

export function DayCellButton({ cell, mark, selected = false, onOpen }: DayCellButtonProps) {
  return (
    <button
      type="button"
      className={clsx(styles.day, cell.today && styles.today, cell.off && styles.off, selected && styles.selected)}
      aria-label={`${formatDayLabel(cell.date)}${mark ? ` ${mark.description ?? mark.text}` : ""}`}
      aria-current={selected ? "date" : undefined}
      onClick={() => {
        onOpen(cell.date);
      }}
    >
      <span className={styles.number}>{parseIsoDate(cell.date).getDate()}</span>
      {mark && <span className={clsx(styles.mark, mark.half && styles.halfMark)}>{mark.text}</span>}
    </button>
  );
}
