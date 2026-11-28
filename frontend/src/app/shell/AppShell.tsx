import type { ReactNode } from "react";

import type { Session } from "@/features/session/session";

import styles from "./AppShell.module.css";
import { MenuSheet } from "./MenuSheet";

interface AppShellProps {
  session: Session;
  pathname: string;
  children: ReactNode;
}

export function AppShell({ session, pathname, children }: AppShellProps) {
  return (
    <>
      <MenuSheet session={session} pathname={pathname} />
      <main className={styles.content}>{children}</main>
    </>
  );
}
