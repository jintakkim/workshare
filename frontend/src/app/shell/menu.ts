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

const TIME_PREFERENCE_HREF = "/sharing-shop/time-preference";

const staffMenu: MenuEntry[] = [
  {
    label: "나눔가게 활동",
    items: [
      { label: "배정", href: "/sharing-shop" },
      { label: "선호 시간대", href: TIME_PREFERENCE_HREF },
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
  {
    label: "식당지원",
    items: [
      { label: "식당지원표", href: "/cafeteria-support/schedule" },
      { label: "내 식당지원 일정", href: "/cafeteria-support" },
      { label: "받은·보낸 요청", href: "/cafeteria-support/exchange" },
    ],
  },
  { label: "기계실 업무", href: "/facility-chores" },
  { label: "직원 프로필", href: "/employees" },
  { label: "내 프로필", href: "/employees/me" },
];

const adminMenu: MenuEntry[] = [
  { label: "휴가 일정", href: "/admin/leave" },
  { label: "전체 일정", href: "/leave/team" },
  { label: "직원", href: "/admin/employees" },
  { label: "비밀번호 초기화", href: "/admin/passwords" },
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
  { label: "기계실 업무", href: "/facility-chores" },
  { label: "알림", href: "/admin/notifications" },
];

export function getMenu(session: Session): MenuEntry[] {
  if (session.role === "ADMIN") return adminMenu;
  if (session.sharingShopMember) return staffMenu;
  // Only sharing shop members pick a preferred shift, so the others do not see the screen in the menu.
  return staffMenu.map((entry) =>
    isMenuGroup(entry) ? { ...entry, items: entry.items.filter((item) => item.href !== TIME_PREFERENCE_HREF) } : entry,
  );
}

export function isCurrent(link: MenuLink, pathname: string): boolean {
  return link.href === pathname;
}
