import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import { useState } from "react";

import { getErrorMessage } from "@/shared/api";
import { formatDayLabel } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { MonthGrid } from "@/shared/ui/MonthGrid";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";

import { holidaysQueryOptions, useRemoveHoliday, useSaveHoliday } from "./api";
import styles from "./Admin.module.css";

export function HolidaysPage({
  date,
  onDateChange,
}: {
  date: string | undefined;
  onDateChange: (date: string | undefined) => void;
}) {
  const { data: view, isPlaceholderData } = useQuery({
    ...holidaysQueryOptions(date),
    placeholderData: keepPreviousData,
  });
  const save = useSaveHoliday();
  const remove = useRemoveHoliday();
  const [name, setName] = useState<{ date: string; value: string } | undefined>(undefined);
  if (!view) return null;
  const registered = view.holidayName !== null;
  const nameValue = name?.date === view.date ? name.value : (view.holidayName ?? "");

  return (
    <div className={styles.page}>
      <PageHeading title="휴일" />
      <p className={styles.lead}>복지관이 쉬는 날을 넣어요. 그날은 배정하지 않고, 이미 넣은 휴가는 보관해요.</p>
      <div className={clsx(styles.layout, isPlaceholderData && styles.loading)}>
        <Card>
          <MonthGrid
            month={view.month}
            days={view.days.map((day) => ({ ...day, off: day.weekend || day.registered }))}
            label="휴일 달력"
            onPrevious={() => {
              onDateChange(view.previousMonth);
            }}
            onToday={() => {
              onDateChange(undefined);
            }}
            onNext={() => {
              onDateChange(view.nextMonth);
            }}
            onSelect={onDateChange}
            describe={(day) => (day.registered ? `휴일 ${day.reason ?? ""}` : "근무일")}
            renderMark={(day) => day.registered && <span className={styles.mark}>{day.reason ?? "휴일"}</span>}
          />
        </Card>
        <div className={styles.stack} style={{ marginTop: 0 }}>
          <Card aria-labelledby="holiday-day">
            <h2 id="holiday-day" className={styles.detailTitle}>
              {formatDayLabel(view.date)}
            </h2>
            <p className={styles.muted}>{registered ? "등록된 휴일이에요." : "근무일이에요."}</p>
            {view.holidayEditable ? (
              <form
                className={styles.form}
                style={{ marginTop: 12 }}
                onSubmit={(event) => {
                  event.preventDefault();
                  save.mutate(
                    { date: view.date, name: nameValue },
                    {
                      onSuccess: () => notify.success("휴일을 저장했어요. 그날은 배정하지 않아요."),
                      onError: (error) => notify.error(getErrorMessage(error)),
                    },
                  );
                }}
              >
                <label className={styles.field}>
                  휴일 이름 <small className={styles.muted}>비워 두어도 돼요</small>
                  <input
                    maxLength={40}
                    value={nameValue}
                    placeholder="예: 개천절"
                    onChange={(event) => {
                      setName({ date: view.date, value: event.target.value });
                    }}
                  />
                </label>
                <Button type="submit" disabled={save.isPending}>
                  {registered ? "이름 저장" : "휴일로 지정"}
                </Button>
                {registered && (
                  <Button
                    variant="secondary"
                    disabled={remove.isPending}
                    onClick={() => {
                      remove.mutate(view.date, {
                        onSuccess: () => notify.success("휴일을 취소했어요. 평일이면 다시 배정해요."),
                        onError: (error) => notify.error(getErrorMessage(error)),
                      });
                    }}
                  >
                    휴일 취소
                  </Button>
                )}
              </form>
            ) : (
              <p className={styles.muted} style={{ marginTop: 10 }}>
                지난 날짜와 주말은 바꿀 수 없어요.
              </p>
            )}
          </Card>
          <Card aria-labelledby="holiday-list">
            <h2 id="holiday-list">이번 달 휴일</h2>
            {view.holidays.length === 0 ? (
              <p className={styles.muted}>이 달에 등록된 휴일이 없어요.</p>
            ) : (
              <ul className={styles.list}>
                {view.holidays.map((holiday) => (
                  <li key={holiday.date}>
                    <button
                      type="button"
                      className={styles.subtitle}
                      style={{ border: 0, background: "none", padding: 0 }}
                      onClick={() => {
                        onDateChange(holiday.date);
                      }}
                    >
                      {formatDayLabel(holiday.date)}
                    </button>
                    <span className={styles.muted}>{holiday.name || "휴일"}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
