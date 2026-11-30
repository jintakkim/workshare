import { clsx } from "clsx";
import type { ComponentPropsWithRef } from "react";

import styles from "./Button.module.css";

type ButtonProps = ComponentPropsWithRef<"button"> & { variant?: "primary" | "secondary" | "quiet" };

export function Button({ variant = "primary", className, type = "button", ...props }: ButtonProps) {
  return <button {...props} type={type} className={clsx(styles.button, styles[variant], className)} />;
}
