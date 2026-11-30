import { useSuspenseQuery } from "@tanstack/react-query";
import { clsx } from "clsx";

import { getErrorMessage } from "@/shared/api";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";

import { timePreferenceQueryOptions, useSaveTimePreference, type TimePreference } from "./api";
import styles from "./SharingShopText.module.css";

const CHOICES: { value: TimePreference; label: string; detail: string }[] = [
  { value: "ANY", label: "상관없음", detail: "오전·오후 어느 쪽이든 괜찮아요" },
  { value: "MORNING", label: "오전 선호", detail: "되도록 오전에 배정돼요" },
  { value: "EVENING", label: "오후 선호", detail: "되도록 오후에 배정돼요" },
];

export function TimePreferencePage() {
  const { data: settings } = useSuspenseQuery(timePreferenceQueryOptions);
  const save = useSaveTimePreference();
  // While a choice is being saved it already shows as chosen, so the tap feels immediate.
  const current = save.isPending ? save.variables : settings.timePreference;

  return (
    <div className={styles.page}>
      <PageHeading title="나눔가게" section="선호 시간대" />
      <h2 className={styles.question}>언제 일하고 싶어요?</h2>
      {settings.canChange ? (
        <div className={styles.choices} role="radiogroup" aria-label="선호 시간대">
          {CHOICES.map((choice) => (
            <button
              key={choice.value}
              type="button"
              role="radio"
              aria-checked={choice.value === current}
              aria-label={choice.label}
              className={clsx(styles.choice, choice.value === current && styles.chosen)}
              disabled={save.isPending}
              onClick={() => {
                if (choice.value === settings.timePreference) return;
                save.mutate(choice.value, {
                  onSuccess: () => notify.success("선호 시간대를 저장했어요. 다음 추첨부터 반영돼요."),
                  onError: (error) => notify.error(getErrorMessage(error)),
                });
              }}
            >
              <span className={styles.choiceText}>
                <strong>{choice.label}</strong>
                <span>{choice.detail}</span>
              </span>
              <span className={styles.check} aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : (
        <p className={styles.callout}>선호 시간대는 나눔가게 담당 직원만 고를 수 있어요.</p>
      )}
      <p className={styles.note}>
        다음 추첨부터 반영되고, 같은 조건이면 선호를 더 많이 맞추는 쪽으로 배정해요. 선호대로 되지 않는 날도 있어요.
      </p>
    </div>
  );
}
