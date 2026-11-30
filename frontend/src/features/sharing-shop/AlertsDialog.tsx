import { clsx } from "clsx";
import { Dialog } from "radix-ui";

import styles from "./AlertsDialog.module.css";
import { parseWarning } from "./warnings";

// Staffing warnings sit behind a red "!" beside the date, so the rosters stay in front.
export function AlertsDialog({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null;
  const title = `경고 ${warnings.length}건`;
  return (
    <Dialog.Root>
      <Dialog.Trigger className={styles.dot} aria-label={`${title} 보기`}>
        !
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog} aria-describedby={undefined}>
          <div className={styles.heading}>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className={styles.close} aria-label="닫기">
              ×
            </Dialog.Close>
          </div>
          <ul className={styles.list}>
            {warnings.map((text) => {
              const warning = parseWarning(text);
              return (
                <li key={text}>
                  {warning.shift && (
                    <span className={clsx(styles.shift, warning.shift === "오후" && styles.evening)}>
                      {warning.shift}
                    </span>
                  )}
                  <span className={styles.body}>
                    <strong>{warning.title}</strong>
                    {warning.detail && <span>{warning.detail}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
