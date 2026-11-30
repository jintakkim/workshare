import { Dialog } from "radix-ui";
import type { ReactNode } from "react";

import styles from "./BottomSheet.module.css";

interface BottomSheetProps {
  title: string;
  trigger: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}

// A form that is only needed now and then rises from the bottom when asked for, instead of sitting on the page.
export function BottomSheet({ title, trigger, open, onOpenChange, children }: BottomSheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.sheet} aria-describedby={undefined}>
          <span className={styles.grip} aria-hidden="true" />
          <div className={styles.heading}>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className={styles.close} aria-label="닫기">
              ×
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
