import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { getErrorMessage } from "@/shared/api";
import type { IsoDate } from "@/shared/lib/dates";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { Button } from "@/shared/ui/Button";
import { notify } from "@/shared/ui/notify";

import { shiftEditorQueryOptions, useSaveShifts, type ShiftEditor } from "./api";
import styles from "./ShiftEditSheet.module.css";

type Shift = "morning" | "evening";

const SHIFTS: { key: Shift; label: string }[] = [
  { key: "morning", label: "오전" },
  { key: "evening", label: "오후" },
];

// After the draw, an administrator can move people between today's shifts; everyone affected gets a notice.
export function ShiftEditSheet({ date }: { date: IsoDate }) {
  const [open, setOpen] = useState(false);
  return (
    <BottomSheet
      title="배정 바꾸기"
      open={open}
      onOpenChange={setOpen}
      trigger={<Button variant="secondary">배정 바꾸기</Button>}
    >
      {open && (
        <EditorLoader
          date={date}
          onDone={() => {
            setOpen(false);
          }}
        />
      )}
    </BottomSheet>
  );
}

function EditorLoader({ date, onDone }: { date: IsoDate; onDone: () => void }) {
  const { data: editor, error } = useQuery(shiftEditorQueryOptions(date));
  if (error) return <p className={styles.note}>{getErrorMessage(error)}</p>;
  if (!editor) return <p className={styles.note}>불러오는 중…</p>;
  if (!editor.editable) return <p className={styles.note}>{editor.blockReason}</p>;
  return <EditorForm editor={editor} onDone={onDone} />;
}

function EditorForm({ editor, onDone }: { editor: ShiftEditor; onDone: () => void }) {
  const save = useSaveShifts(editor.date);
  const [selected, setSelected] = useState<Record<Shift, number[]>>({
    morning: editor.morning,
    evening: editor.evening,
  });

  const toggle = (shift: Shift, employeeId: number) => {
    setSelected((current) => ({
      ...current,
      [shift]: current[shift].includes(employeeId)
        ? current[shift].filter((id) => id !== employeeId)
        : [...current[shift], employeeId],
    }));
  };

  return (
    <div className={styles.form}>
      <p className={styles.note}>
        오전 {selected.morning.length}명 · 오후 {selected.evening.length}명. 저장하면 담당이 바뀐 직원에게 알림이 가요.
      </p>
      <ul className={styles.list}>
        {editor.candidates.map((candidate) => (
          <li key={candidate.id}>
            <span className={styles.name}>
              {candidate.name}
              {candidate.note && <span className={styles.candidateNote}>{candidate.note}</span>}
            </span>
            <span className={styles.toggles}>
              {SHIFTS.map(({ key, label }) => {
                const pressed = selected[key].includes(candidate.id);
                const available = key === "morning" ? candidate.morningAvailable : candidate.eveningAvailable;
                return (
                  <button
                    key={key}
                    type="button"
                    className={styles.toggle}
                    aria-pressed={pressed}
                    aria-label={`${candidate.name} ${label}`}
                    disabled={!available && !pressed}
                    onClick={() => {
                      toggle(key, candidate.id);
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
      <Button
        loading={save.isPending}
        onClick={() => {
          save.mutate(selected, {
            onSuccess: () => {
              notify.success("나눔가게 배정을 바꿨어요.");
              onDone();
            },
            onError: (error) => notify.error(getErrorMessage(error)),
          });
        }}
      >
        저장
      </Button>
    </div>
  );
}
