import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { clsx } from "clsx";

import { getErrorMessage } from "@/shared/api";
import { ATTENDANCES, getAttendanceLabel, isHalfDay } from "@/shared/lib/attendance";
import { formatClockTime, formatDayLabel } from "@/shared/lib/dates";
import { Card } from "@/shared/ui/Card";
import { MonthGrid } from "@/shared/ui/MonthGrid";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";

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
  if (!view) return null;
  const selectedName = view.employees.find((employee) => employee.id === view.selectedEmployeeId)?.name;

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
                  <span className={clsx(styles.mark, isHalfDay(day.attendance) && styles.halfMark)}>
                    {getAttendanceLabel(day.attendance)}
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
            <div className={styles.choices} role="group" aria-label="근무 상태">
              {ATTENDANCES.map((attendance) => (
                <button
                  key={attendance.value}
                  type="button"
                  aria-pressed={attendance.value === view.attendance}
                  disabled={!view.editable || save.isPending}
                  onClick={() => {
                    if (view.selectedEmployeeId === null || attendance.value === view.attendance) return;
                    save.mutate(
                      { employeeId: view.selectedEmployeeId, date: view.date, attendance: attendance.value },
                      {
                        onSuccess: ({ warning }) => {
                          if (warning) notify.error(warning);
                          else notify.success("직원의 근무 상태를 저장했어요.");
                        },
                        onError: (error) => notify.error(getErrorMessage(error)),
                      },
                    );
                  }}
                >
                  {attendance.label}
                </button>
              ))}
            </div>
          )}
          <p className={styles.muted} style={{ marginTop: 14 }}>
            {view.editable
              ? "연차·병가는 하루 업무에서 빠진다. 오전 반차는 오후만, 오후 반차는 오전만 배정한다. 취소하려면 정상 출근을 누른다."
              : reason}
          </p>
        </Card>
      </div>
    </div>
  );
}
