import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { useState } from "react";

import { getErrorMessage } from "@/shared/api";
import { formatClockTime, parseIsoDate } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";

import { supportRosterQueryOptions, useSaveSupportRequirement, useSaveSupportRoster, type SupportRoster } from "./api";
import styles from "./Admin.module.css";

function shiftMonth(month: string, step: number): string {
  const [year = 0, value = 1] = month.split("-").map(Number);
  return format(new Date(year, value - 1 + step, 1), "yyyy-MM");
}

export function SupportRosterPage({
  month,
  onMonthChange,
}: {
  month: string | undefined;
  onMonthChange: (month: string | undefined) => void;
}) {
  const { data: roster, isPlaceholderData } = useQuery({
    ...supportRosterQueryOptions(month),
    placeholderData: keepPreviousData,
  });
  if (!roster) return null;
  // Edits belong to one month; moving to another month starts from what is saved there.
  return (
    <div className={styles.page}>
      <PageHeading title="식당지원표" />
      <p className={styles.lead}>
        날짜마다 식당지원 담당을 골라 한 번에 저장해요. 그날 변경은 {formatClockTime(roster.cutoff)}에 마감돼요.
      </p>
      <RequirementCard roster={roster} />
      <RosterEditor key={roster.month} roster={roster} loading={isPlaceholderData} onMonthChange={onMonthChange} />
    </div>
  );
}

function RequirementCard({ roster }: { roster: SupportRoster }) {
  const save = useSaveSupportRequirement();
  const [value, setValue] = useState(String(roster.required));
  return (
    <Card style={{ marginTop: 16 }}>
      <form
        className={styles.row}
        style={{ alignItems: "end" }}
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(Number(value), {
            onSuccess: () => notify.success("지원 필요 인원을 저장했어요. 이미 짠 명단은 그대로예요."),
            onError: (error) => notify.error(getErrorMessage(error)),
          });
        }}
      >
        <label className={styles.field}>
          하루 지원 필요 인원
          <input
            type="number"
            min={0}
            max={10}
            inputMode="numeric"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
            }}
          />
        </label>
        <Button type="submit" variant="secondary" disabled={save.isPending || Number(value) === roster.required}>
          저장
        </Button>
      </form>
    </Card>
  );
}

function RosterEditor({
  roster,
  loading,
  onMonthChange,
}: {
  roster: SupportRoster;
  loading: boolean;
  onMonthChange: (month: string | undefined) => void;
}) {
  const save = useSaveSupportRoster(roster.month);
  const [edits, setEdits] = useState<Record<string, number[]>>({});
  const editedDates = Object.keys(edits);

  const toggle = (date: string, saved: number[], employeeId: number) => {
    setEdits((current) => {
      const selected = current[date] ?? saved;
      const next = selected.includes(employeeId)
        ? selected.filter((id) => id !== employeeId)
        : [...selected, employeeId];
      const unchanged = next.length === saved.length && next.every((id) => saved.includes(id));
      const rest = Object.fromEntries(Object.entries(current).filter(([key]) => key !== date));
      return unchanged ? rest : { ...rest, [date]: next };
    });
  };

  const leave = (step: number | undefined) => {
    if (editedDates.length > 0 && !window.confirm("저장하지 않은 변경이 있어요. 다른 달로 갈까요?")) return;
    onMonthChange(step === undefined ? undefined : shiftMonth(roster.month, step));
  };

  return (
    <Card className={clsx(loading && styles.loading)} style={{ marginTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <h2 style={{ margin: 0 }}>{roster.month.replace(/^(\d+)-0?(\d+)$/, "$1년 $2월")}</h2>
        <div className={styles.chips}>
          <button
            type="button"
            className={styles.chip}
            aria-label="이전 달"
            onClick={() => {
              leave(-1);
            }}
          >
            ‹
          </button>
          <button
            type="button"
            className={styles.chip}
            onClick={() => {
              leave(undefined);
            }}
          >
            이번 달
          </button>
          <button
            type="button"
            className={styles.chip}
            aria-label="다음 달"
            onClick={() => {
              leave(1);
            }}
          >
            ›
          </button>
        </div>
      </div>
      <ul className={styles.list} style={{ marginTop: 10 }}>
        {roster.days.map((day) => {
          const selected = edits[day.date] ?? day.selected;
          const short = selected.length !== day.required;
          return (
            <li key={day.date} style={{ display: "grid", gap: 8, opacity: day.working ? 1 : 0.45 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <strong>
                  {format(parseIsoDate(day.date), "M월 d일 (E)", { locale: ko })}
                  {day.date === roster.today && <span className={styles.muted}> · 오늘</span>}
                </strong>
                {day.working && (
                  <span className={clsx(styles.muted, short && styles.danger)}>
                    {selected.length}/{day.required}명
                  </span>
                )}
              </div>
              {!day.working ? (
                <span className={styles.muted}>쉬는 날</span>
              ) : (
                <div className={styles.chips}>
                  {day.candidates.map((candidate) => (
                    <button
                      key={candidate.id}
                      type="button"
                      className={styles.chip}
                      aria-pressed={selected.includes(candidate.id)}
                      disabled={!day.editable}
                      onClick={() => {
                        toggle(day.date, day.selected, candidate.id);
                      }}
                    >
                      {candidate.name}
                    </button>
                  ))}
                </div>
              )}
              {day.onLeaveNames.length > 0 && (
                <span className={styles.muted}>휴가 · {day.onLeaveNames.join(", ")}</span>
              )}
            </li>
          );
        })}
      </ul>
      {editedDates.length > 0 && (
        <div className={styles.saveBar}>
          <span>{editedDates.length}일 바뀜</span>
          <Button
            variant="secondary"
            disabled={save.isPending}
            onClick={() => {
              save.mutate(
                editedDates.map((date) => ({ date, employeeIds: edits[date] ?? [] })),
                {
                  onSuccess: () => {
                    setEdits({});
                    notify.success("월별 지원표를 저장했어요.");
                  },
                  onError: (error) => notify.error(getErrorMessage(error)),
                },
              );
            }}
          >
            저장
          </Button>
        </div>
      )}
    </Card>
  );
}
