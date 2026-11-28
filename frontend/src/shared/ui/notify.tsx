import { clsx } from "clsx";
import { toast } from "sonner";

import styles from "./toast.module.css";

// Sonner places and animates the toast; the pill inside keeps the app's own shape, as wide as its text.
function show(message: string, tone: "success" | "error") {
  return toast.custom(
    () => (
      <div
        className={clsx(styles.toast, tone === "error" && styles.error)}
        role={tone === "error" ? "alert" : "status"}
      >
        {message}
      </div>
    ),
    { className: styles.slot },
  );
}

export const notify = {
  success: (message: string) => show(message, "success"),
  error: (message: string) => show(message, "error"),
};
