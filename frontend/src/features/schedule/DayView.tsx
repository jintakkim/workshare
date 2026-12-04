import { useState } from "react";

import { getErrorMessage } from "@/shared/api";
import { getAttendanceLabel, toLeaveTime, type Attendance } from "@/shared/lib/attendance";
import { formatDayLabel } from "@/shared/lib/dates";
import { withDirection } from "@/shared/lib/korean";
import { HourRangePicker } from "@/shared/ui/HourRangePicker";
import { notify } from "@/shared/ui/notify";

import { useSaveDay, type DayCell } from "./api";
import styles from "./Calendar.module.css";
import { getMyMark, getOffDayNote } from "./marks";
import { StatusWheel } from "./StatusWheel";
import { WeekStrip } from "./WeekStrip";

interface DayViewProps {
  cell: DayCell;
  cellsByDate: Map<string, DayCell>;
  onOpen: (date: string) => void;
  onClose: () => void;
}

interface Choice {
  date: string;
  value: Attendance;
  start: number;
  end: number;
}

function describe(cell: DayCell): string | undefined {
  if (cell.off) {
    return getOffDayNote(cell.holiday);
  }
  return cell.editable ? undefined : "지금은 이 날짜를 바꿀 수 없어요.";
}

function toHour(time: string | null | undefined, fallback: number): number {
  return time ? Number(time.slice(0, 2)) : fallback;
}

function getSavedChoice(cell: DayCell): Choice {
  return {
    date: cell.date,
    value: cell.attendance,
    start: toHour(cell.leaveStart, 9),
    end: toHour(cell.leaveEnd, 10),
  };
}

export function DayView({ cell, cellsByDate, onOpen, onClose }: DayViewProps) {
  const save = useSaveDay();
  const saved = getSavedChoice(cell);
  const [chosen, setChosen] = useState<Choice>(saved);
  const choice = chosen.date === cell.date ? chosen : saved;
  const hourly = choice.value === "HOURLY_LEAVE";
  const changed =
    choice.value !== saved.value || (hourly && (choice.start !== saved.start || choice.end !== saved.end));
  const note = describe(cell);
  const submit = () => {
    save.mutate(
      {
        date: cell.date,
        attendance: choice.value,
        leaveStart: hourly ? toLeaveTime(choice.start) : null,
        leaveEnd: hourly ? toLeaveTime(choice.end) : null,
      },
      {
        onSuccess: ({ warning }) => {
          if (warning) notify.error(warning);
          else notify.success("근무 상태를 저장했어요. 모든 활동에 똑같이 적용돼요.");
        },
        onError: (error) => {
          setChosen(saved);
          notify.error(getErrorMessage(error));
        },
      },
    );
  };

  return (
    <section className={styles.dayView} aria-labelledby="calendar-day-title">
      <WeekStrip date={cell.date} cellsByDate={cellsByDate} getMark={getMyMark} onOpen={onOpen} onClose={onClose} />
      <div className={styles.sheet}>
        <h2 id="calendar-day-title">{formatDayLabel(cell.date)}</h2>
        {note && <p className={styles.dayNote}>{note}</p>}
        {!cell.off && (
          <div className={styles.form}>
            <StatusWheel
              key={cell.date}
              value={choice.value}
              locked={!cell.editable || save.isPending}
              onChange={(value) => {
                setChosen({ ...choice, value });
              }}
            />
            {hourly && (
              <HourRangePicker
                start={choice.start}
                end={choice.end}
                disabled={!cell.editable || save.isPending}
                onChange={({ start, end }) => {
                  setChosen({ ...choice, start, end });
                }}
              />
            )}
            {/* The button only appears once a different status is picked, so an untouched day shows nothing to press. */}
            {cell.editable && (changed || save.isPending) && (
              <button type="button" className={styles.save} disabled={save.isPending} onClick={submit}>
                {save.isPending ? "저장하는 중…" : `${withDirection(getAttendanceLabel(choice.value))} 바꾸기`}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
