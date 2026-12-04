import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import { useState } from "react";

import { getErrorMessage } from "@/shared/api";
import {
  ATTENDANCES,
  getLeaveKindLabel,
  getLeaveMark,
  isPartialDay,
  toLeaveTime,
  type Attendance,
} from "@/shared/lib/attendance";
import { formatClockTime, formatDayLabel } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { HourRangePicker } from "@/shared/ui/HourRangePicker";
import { MonthGrid } from "@/shared/ui/MonthGrid";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";
import { Switch } from "@/shared/ui/Switch";

import { adminLeaveQueryOptions, useSaveEmployeeLeave } from "./api";
import styles from "./Admin.module.css";

interface AdminLeavePageProps {
  employeeId: number | undefined;
  date: string | undefined;
  onChange: (next: { employeeId?: number | undefined; date?: string | undefined }) => void;
}

export function AdminLeavePage({ employeeId, date, onChange }: AdminLeavePageProps) {
  const { data: view, isPlaceholderData } = useQuery({
    ...adminLeaveQueryOptions(employeeId, date),
    placeholderData: keepPreviousData,
  });
  const save = useSaveEmployeeLeave();
  // With "시간 단위로 넣기" on, picking annual or sick leave only chooses the kind; the hours are saved below.
  const [hourDraft, setHourDraft] = useState<{ key: string; on: boolean; kind: Attendance } | null>(null);
  if (!view) return null;
  const selectedName = view.employees.find((employee) => employee.id === view.selectedEmployeeId)?.name;
  const dayKey = `${view.selectedEmployeeId ?? ""}-${view.date}`;
  const savedByHours = Boolean(view.leaveStart) && view.attendance !== null;
  const byHours =
    hourDraft?.key === dayKey
      ? hourDraft
      : { key: dayKey, on: savedByHours, kind: savedByHours && view.attendance ? view.attendance : "VACATION" };

  const saveLeave = (attendance: Attendance, hours?: { start: number; end: number }) => {
    if (view.selectedEmployeeId === null) return;
    save.mutate(
      {
        employeeId: view.selectedEmployeeId,
        date: view.date,
        attendance,
        leaveStart: hours ? toLeaveTime(hours.start) : null,
        leaveEnd: hours ? toLeaveTime(hours.end) : null,
      },
      {
        onSuccess: ({ warning }) => {
          setHourDraft(null);
          if (warning) notify.error(warning);
          else notify.success("직원의 근무 상태를 저장했어요.");
        },
        onError: (error) => notify.error(getErrorMessage(error)),
      },
    );
  };

  const reason = !view.businessDay
    ? "주말·휴일에는 휴가를 넣지 않아요."
    : view.selectedEmployeeId === null
      ? "직원을 먼저 등록해주세요."
      : "입력이 마감되었거나 근무 기간이 아닌 날짜예요.";

  return (
    <div className={styles.page}>
      <PageHeading title="휴가 일정" />
      <p className={styles.lead}>
        직원과 날짜를 골라 근무 상태를 넣어요. 그날 입력은 {formatClockTime(view.cutoff)}에 마감돼요.
      </p>
      <div className={clsx(styles.layout, isPlaceholderData && styles.loading)}>
        <Card>
          <label className={styles.field}>
            일정을 볼 직원
            <select
              value={view.selectedEmployeeId ?? ""}
              disabled={view.employees.length === 0}
              onChange={(event) => {
                onChange({ employeeId: Number(event.target.value), date: view.date });
              }}
            >
              {view.employees.length === 0 && <option value="">등록된 직원 없음</option>}
              {view.employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                  {employee.excludedByAdmin ? " · 제외 직원" : ""}
                </option>
              ))}
            </select>
          </label>
          <div style={{ marginTop: 18 }}>
            <MonthGrid
              month={view.month}
              days={view.days}
              label="직원 월별 휴가 달력"
              onPrevious={() => {
                onChange({ employeeId, date: view.previousMonth });
              }}
              onToday={() => {
                onChange({ employeeId, date: undefined });
              }}
              onNext={() => {
                onChange({ employeeId, date: view.nextMonth });
              }}
              onSelect={(next) => {
                onChange({ employeeId, date: next });
              }}
              renderMark={(day) =>
                day.attendance && day.attendance !== "WORK" ? (
                  <span className={clsx(styles.mark, isPartialDay(day.attendance, day) && styles.halfMark)}>
                    {getLeaveMark(day.attendance, day)}
                  </span>
                ) : (
                  day.holiday && <span className={styles.mark}>{day.holiday || "휴일"}</span>
                )
              }
            />
          </div>
        </Card>
        <Card aria-labelledby="admin-leave-day">
          <h2 id="admin-leave-day" className={styles.detailTitle}>
            {formatDayLabel(view.date)}
          </h2>
          {selectedName && <p className={styles.subtitle}>{selectedName} 님</p>}
          {view.selectedEmployeeId !== null && (
            <>
              <div className={styles.byHours}>
                <span>시간 단위로 넣기</span>
                <Switch
                  checked={byHours.on}
                  label="시간 단위로 넣기"
                  disabled={!view.editable || save.isPending}
                  onChange={() => {
                    setHourDraft({ ...byHours, on: !byHours.on });
                  }}
                />
              </div>
              <div className={styles.choices} role="group" aria-label="근무 상태">
                {ATTENDANCES.map((attendance) => (
                  <button
                    key={attendance.value}
                    type="button"
                    aria-pressed={
                      byHours.on
                        ? attendance.value === byHours.kind
                        : attendance.value === view.attendance && !savedByHours
                    }
                    disabled={!view.editable || save.isPending || (byHours.on && !attendance.hourly)}
                    onClick={() => {
                      if (byHours.on) {
                        setHourDraft({ ...byHours, kind: attendance.value });
                        return;
                      }
                      if (attendance.value !== view.attendance || savedByHours) saveLeave(attendance.value);
                    }}
                  >
                    {attendance.label}
                  </button>
                ))}
              </div>
              {byHours.on && (
                <HourlyLeaveForm
                  key={`${dayKey}-${view.leaveStart ?? ""}-${view.leaveEnd ?? ""}`}
                  label={`${getLeaveKindLabel(byHours.kind, true)} 저장`}
                  initialStart={view.leaveStart ? Number(view.leaveStart.slice(0, 2)) : 9}
                  initialEnd={view.leaveEnd ? Number(view.leaveEnd.slice(0, 2)) : 10}
                  disabled={!view.editable || save.isPending}
                  onSave={(hours) => {
                    saveLeave(byHours.kind, hours);
                  }}
                />
              )}
            </>
          )}
          <p className={styles.muted} style={{ marginTop: 14 }}>
            {view.editable
              ? "연차·병가는 하루 업무에서 빠진다. 오전 반차는 오후만, 오후 반차는 오전만 배정한다. 시간 단위 연차·병가는 나눔가게 시작 시각(09:00·16:00)에 걸친 시간대만 뺀다. 취소하려면 정상 출근을 누른다."
              : reason}
          </p>
        </Card>
      </div>
    </div>
  );
}

function HourlyLeaveForm({
  label,
  initialStart,
  initialEnd,
  disabled,
  onSave,
}: {
  label: string;
  initialStart: number;
  initialEnd: number;
  disabled: boolean;
  onSave: (hours: { start: number; end: number }) => void;
}) {
  const [hours, setHours] = useState({ start: initialStart, end: initialEnd });
  return (
    <div>
      <HourRangePicker start={hours.start} end={hours.end} disabled={disabled} onChange={setHours} />
      <Button
        style={{ width: "100%", marginTop: 12 }}
        disabled={disabled}
        onClick={() => {
          onSave(hours);
        }}
      >
        {label}
      </Button>
    </div>
  );
}
