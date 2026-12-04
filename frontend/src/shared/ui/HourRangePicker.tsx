import { LEAVE_HOURS } from "@/shared/lib/attendance";

import styles from "./HourRangePicker.module.css";

interface HourRangePickerProps {
  start: number;
  end: number;
  disabled?: boolean;
  onChange: (range: { start: number; end: number }) => void;
}

// Hourly leave: a start and an end hour, so the end always comes after the start.
export function HourRangePicker({ start, end, disabled = false, onChange }: HourRangePickerProps) {
  return (
    <div className={styles.range} role="group" aria-label="시간 연차 시각">
      <label className={styles.field}>
        시작
        <select
          value={start}
          disabled={disabled}
          onChange={(event) => {
            const next = Number(event.target.value);
            onChange({ start: next, end: Math.max(end, next + 1) });
          }}
        >
          {LEAVE_HOURS.slice(0, -1).map((hour) => (
            <option key={hour} value={hour}>
              {hour}:00
            </option>
          ))}
        </select>
      </label>
      <span className={styles.dash} aria-hidden="true">
        ~
      </span>
      <label className={styles.field}>
        끝
        <select
          value={end}
          disabled={disabled}
          onChange={(event) => {
            onChange({ start, end: Number(event.target.value) });
          }}
        >
          {LEAVE_HOURS.filter((hour) => hour > start).map((hour) => (
            <option key={hour} value={hour}>
              {hour}:00
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
