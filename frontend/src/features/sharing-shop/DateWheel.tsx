import { clsx } from "clsx";
import type { KeyboardEvent } from "react";

import { formatDayLabel, formatWeekday, isWeekend, parseIsoDate, type IsoDate } from "@/shared/lib/dates";

import styles from "./DateWheel.module.css";

interface DateWheelProps {
  dates: IsoDate[];
  activeIndex: number;
  viewportRef: (element: HTMLElement | null) => void;
  setSlideRef: (index: number) => (element: HTMLElement | null) => void;
  onPick: (index: number) => void;
}

export function DateWheel({ dates, activeIndex, viewportRef, setSlideRef, onPick }: DateWheelProps) {
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    onPick(activeIndex + (event.key === "ArrowLeft" ? -1 : 1));
  };

  return (
    <div className={styles.viewport} ref={viewportRef} role="group" aria-label="날짜 선택" onKeyDown={handleKeyDown}>
      <div className={styles.container}>
        {dates.map((date, index) => (
          <div key={date} className={styles.slide}>
            <button
              ref={setSlideRef(index)}
              type="button"
              className={clsx(styles.day, isWeekend(date) && styles.weekend)}
              aria-pressed={index === activeIndex}
              aria-label={formatDayLabel(date)}
              tabIndex={index === activeIndex ? 0 : -1}
              onClick={() => {
                onPick(index);
              }}
            >
              <span>{formatWeekday(date)}</span>
              <strong>{parseIsoDate(date).getDate()}</strong>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
