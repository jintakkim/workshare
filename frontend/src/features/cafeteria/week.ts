import { parseIsoDate, shiftIsoDate, type IsoDate } from "@/shared/lib/dates";

// Cafeteria support runs Monday to Friday; one page shows two such weeks, ten days in all.
export const WEEKS_PER_PAGE = 2;

export function getWeekStart(date: IsoDate): IsoDate {
  const day = parseIsoDate(date).getDay();
  return shiftIsoDate(date, day === 0 ? -6 : 1 - day);
}

export function getPageDays(weekStart: IsoDate): IsoDate[] {
  return Array.from({ length: WEEKS_PER_PAGE }, (_, week) =>
    Array.from({ length: 5 }, (_, day) => shiftIsoDate(weekStart, week * 7 + day)),
  ).flat();
}

export function getPageMonths(weekStart: IsoDate): string[] {
  return [...new Set(getPageDays(weekStart).map((date) => date.slice(0, 7)))];
}
