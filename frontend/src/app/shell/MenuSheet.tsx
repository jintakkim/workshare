import { useNavigate } from "@tanstack/react-router";
import { clsx } from "clsx";
import { Accordion, Dialog, VisuallyHidden } from "radix-ui";
import { useState } from "react";

import { getHomePath, useLogout, type Session } from "@/features/session/session";
import { getErrorMessage } from "@/shared/api";
import { AppLink } from "@/shared/ui/AppLink";
import { notify } from "@/shared/ui/notify";

import { InstallGuideDialog } from "./InstallGuideDialog";
import { getMenu, isCurrent, isMenuGroup, type MenuLink } from "./menu";
import { useInstall } from "./useInstall";
import styles from "./MenuSheet.module.css";

interface MenuSheetProps {
  session: Session;
  pathname: string;
}

export function MenuSheet({ session, pathname }: MenuSheetProps) {
  const [open, setOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const installer = useInstall();
  const logout = useLogout();
  const navigate = useNavigate();
  const menu = getMenu(session);
  const openGroups = menu.filter(isMenuGroup).filter((group) => group.items.some((item) => isCurrent(item, pathname)));
  const close = () => {
    setOpen(false);
  };

  const renderLink = (link: MenuLink, className: string | undefined) => {
    const current = isCurrent(link, pathname);
    return (
      <AppLink
        key={link.href}
        href={link.href}
        className={clsx(className, current && styles.current)}
        aria-current={current ? "page" : undefined}
        onClick={close}
      >
        {link.label}
      </AppLink>
    );
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={styles.trigger} aria-label="메뉴 열기">
        <span />
        <span />
        <span />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.sheet} aria-describedby={undefined}>
          <VisuallyHidden.Root asChild>
            <Dialog.Title>메뉴</Dialog.Title>
          </VisuallyHidden.Root>
          <div className={styles.heading}>
            <AppLink className={styles.wordmark} href={getHomePath(session)} aria-label="장복인간 홈" onClick={close}>
              <span>장복</span>
              <span>인간</span>
            </AppLink>
            <Dialog.Close className={styles.close} aria-label="메뉴 닫기">
              ×
            </Dialog.Close>
          </div>
          <nav aria-label={session.role === "ADMIN" ? "관리 기능" : "직원 메뉴"}>
            <Accordion.Root
              type="multiple"
              className={styles.list}
              defaultValue={openGroups.map((group) => group.label)}
            >
              {menu.map((entry) =>
                isMenuGroup(entry) ? (
                  <Accordion.Item key={entry.label} value={entry.label} className={styles.group}>
                    <Accordion.Header asChild>
                      <div>
                        <Accordion.Trigger className={styles.groupToggle}>
                          <span>{entry.label}</span>
                          <span className={styles.groupArrow} aria-hidden="true" />
                        </Accordion.Trigger>
                      </div>
                    </Accordion.Header>
                    <Accordion.Content className={styles.groupContent}>
                      <div className={styles.subList}>
                        {entry.items.map((item) => renderLink(item, styles.subItem))}
                      </div>
                    </Accordion.Content>
                  </Accordion.Item>
                ) : (
                  renderLink(entry, styles.item)
                ),
              )}
            </Accordion.Root>
            {installer.available && (
              <button
                type="button"
                className={styles.item}
                onClick={() => {
                  close();
                  void installer.install().then((prompted) => {
                    if (!prompted) setGuideOpen(true);
                  });
                }}
              >
                홈 화면에 추가
              </button>
            )}
          </nav>
          <div className={styles.footer}>
            {session.role === "ADMIN" && (
              <AppLink className={styles.footerLink} href="/sharing-shop" onClick={close}>
                일반 화면 보기
              </AppLink>
            )}
            <button
              type="button"
              className={styles.logout}
              disabled={logout.isPending}
              onClick={() => {
                logout.mutate(undefined, {
                  onSuccess: () => {
                    void navigate({ to: "/login", search: { logout: true } });
                  },
                  onError: (error) => {
                    notify.error(getErrorMessage(error));
                  },
                });
              }}
            >
              로그아웃
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
      <InstallGuideDialog open={guideOpen} guide={installer.guide} ios={installer.ios} onOpenChange={setGuideOpen} />
    </Dialog.Root>
  );
}
