import { useState, type ComponentPropsWithRef } from "react";

import styles from "./PasswordInput.module.css";

type PasswordInputProps = Omit<ComponentPropsWithRef<"input">, "type">;

export function PasswordInput({ className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const label = visible ? "비밀번호 숨기기" : "비밀번호 보기";
  return (
    <span className={styles.field}>
      <input {...props} className={className} type={visible ? "text" : "password"} />
      <button
        type="button"
        className={styles.toggle}
        aria-label={label}
        aria-pressed={visible}
        title={label}
        onClick={() => {
          setVisible((current) => !current);
        }}
      >
        {visible ? <EyeClosedIcon /> : <EyeOpenIcon />}
      </button>
    </span>
  );
}

function EyeOpenIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeClosedIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path
        d="M3 3l18 18M9.8 5.2A12 12 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-3.1 3.8M6.2 6.2C3.4 8.1 2 12 2 12s3.5 7 10 7a12 12 0 0 0 5-1.1M10 10a3 3 0 0 0 4 4"
        strokeLinecap="round"
      />
    </svg>
  );
}
