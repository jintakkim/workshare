import { useEffect, useRef } from "react";

import { Card } from "@/shared/ui/Card";

import type { EmployeeView } from "./api";
import styles from "./Profile.module.css";

const formatDate = (value: string) => value.replaceAll("-0", "-").replaceAll("-", ".");

// The percentage moves every frame, so it is written straight to the DOM instead of through React state.
export function ServiceProgress({ employee }: { employee: EmployeeView }) {
  const { startEpochMilli: start, endEpochMilli: end } = employee.serviceStatus;
  const percentRef = useRef<HTMLElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      const ratio = Math.min(1, Math.max(0, (Date.now() - start) / (end - start)));
      if (percentRef.current) percentRef.current.textContent = (ratio * 100).toFixed(7);
      if (fillRef.current) fillRef.current.style.width = `${ratio * 100}%`;
      frame = requestAnimationFrame(update);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) update();
    else frame = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [start, end]);

  return (
    <Card className={styles.card} aria-labelledby="service-progress-title">
      <div className={styles.cardHeading}>
        <h2 id="service-progress-title">복무 현황</h2>
        <span className={styles.dday}>{employee.serviceStatus.dayCountLabel}</span>
      </div>
      <p className={styles.percent}>
        <strong ref={percentRef}>{employee.serviceStatus.progressPercent.toFixed(7)}</strong>%
      </p>
      <div className={styles.bar} aria-hidden="true">
        <span ref={fillRef} style={{ width: `${employee.serviceStatus.progressPercent}%` }} />
      </div>
      <p className={styles.dates}>
        <span>소집 {formatDate(employee.serviceStatus.serviceStartDate)}</span>
        <span>소집해제 {formatDate(employee.serviceStatus.serviceEndDate)}</span>
      </p>
    </Card>
  );
}
