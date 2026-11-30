import { clsx } from "clsx";
import type { ComponentPropsWithoutRef } from "react";

import styles from "./Card.module.css";

export function Card({ className, ...props }: ComponentPropsWithoutRef<"section">) {
  return <section {...props} className={clsx(styles.card, className)} />;
}
