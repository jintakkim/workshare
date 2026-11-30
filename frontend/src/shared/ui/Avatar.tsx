import { clsx } from "clsx";

import { employeePhotoUrl } from "@/shared/lib/photo";

import styles from "./Avatar.module.css";

interface AvatarProps {
  employeeId: number | null;
  name: string;
  photoVersion: number | null;
  className?: string;
  // Large avatars on the profile show the picture to screen readers too.
  label?: string;
}

// The first letter of the name holds the place until (or unless) a profile photo is there.
export function Avatar({ employeeId, name, photoVersion, className, label }: AvatarProps) {
  return (
    <span
      className={clsx(styles.avatar, className)}
      aria-hidden={label === undefined}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {name.slice(0, 1)}
      {employeeId !== null && photoVersion !== null && (
        <img src={employeePhotoUrl(employeeId, photoVersion)} alt="" decoding="async" loading="lazy" />
      )}
    </span>
  );
}
