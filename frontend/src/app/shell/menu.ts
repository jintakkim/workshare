import type { Session } from "@/features/session/session";

export interface MenuLink {
  label: string;
  href: string;
}

export interface MenuGroup {
  label: string;
  items: MenuLink[];
}

export type MenuEntry = MenuLink | MenuGroup;

export function isMenuGroup(entry: MenuEntry): entry is MenuGroup {
  return "items" in entry;
}

const staffMenu: MenuEntry[] = [
  {
    label: "나눔가게 활동",
    items: [
      { label: "배정", href: "/sharing-shop" },
      { label: "선호 시간대", href: "/sharing-shop/time-preference" },
      { label: "선정 기준", href: "/sharing-shop/allocation-rules" },
    ],
  },
  {
    label: "내 일정",
    items: [
      { label: "캘린더", href: "/leave" },
      { label: "휴가 사용 내역", href: "/leave/history" },
    ],
  },
  { label: "내 월급 조회", href: "/pay" },
  { label: "전체 일정", href: "/leave/team" },
  { label: "내 식당지원 일정", href: "/cafeteria-support" },
  { label: "식당지원표", href: "/cafeteria-support/schedule" },
  { label: "직원 프로필", href: "/employees" },
  { label: "내 프로필", href: "/employees/me" },
];

const adminMenu: MenuEntry[] = [
  { label: "휴가 일정", href: "/admin/leave" },
  { label: "전체 일정", href: "/leave/team" },
  { label: "직원", href: "/admin/employees" },
  { label: "휴일", href: "/admin/holidays" },
  {
    label: "나눔가게 활동",
    items: [
      { label: "배정", href: "/admin/sharing-shop" },
      { label: "선정 기준", href: "/sharing-shop/allocation-rules" },
    ],
  },
  { label: "활동", href: "/admin/activities" },
  { label: "식당지원표", href: "/admin/cafeteria-support" },
];

export function getMenu(session: Session): MenuEntry[] {
  return session.role === "ADMIN" ? adminMenu : staffMenu;
}

export function isCurrent(link: MenuLink, pathname: string): boolean {
  return link.href === pathname;
}
