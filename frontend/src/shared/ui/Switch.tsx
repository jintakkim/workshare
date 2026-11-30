import { clsx } from "clsx";

import styles from "./Switch.module.css";

interface SwitchProps {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onChange: () => void;
}

export function Switch({ checked, label, disabled = false, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={clsx(styles.switch, checked && styles.on)}
      disabled={disabled}
      onClick={onChange}
    >
      <span className={styles.thumb} aria-hidden="true" />
    </button>
  );
}
