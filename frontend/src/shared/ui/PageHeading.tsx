import type { ReactNode } from "react";

import styles from "./PageHeading.module.css";

interface PageHeadingProps {
  title: string;
  section?: string;
  children?: ReactNode;
}

// Every screen opens with its area in large type and the sub-screen beside it: "나눔가게 배정".
export function PageHeading({ title, section, children }: PageHeadingProps) {
  return (
    <header className={styles.heading}>
      <h1>
        {title}
        {section && <small>{section}</small>}
      </h1>
      {children}
    </header>
  );
}
