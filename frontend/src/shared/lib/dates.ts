import { addDays, format, parseISO } from "date-fns";
import { ko } from "date-fns/locale";

// The server speaks in ISO dates (2026-11-04) for the welfare center's own calendar day, never instants.
export type IsoDate = string;

export function parseIsoDate(value: IsoDate): Date {
  return parseISO(value);
}

export function toIsoDate(date: Date): IsoDate {
  return format(date, "yyyy-MM-dd");
}

export function shiftIsoDate(value: IsoDate, days: number): IsoDate {
  return toIsoDate(addDays(parseIsoDate(value), days));
}

export function formatDayLabel(value: IsoDate): string {
  return format(parseIsoDate(value), "M월 d일 EEEE", { locale: ko });
}

export function formatWeekday(value: IsoDate): string {
  return format(parseIsoDate(value), "E", { locale: ko });
}

export function isWeekend(value: IsoDate): boolean {
  const day = parseIsoDate(value).getDay();
  return day === 0 || day === 6;
}

// "08:49:00" from the server reads as "08:49".
export function formatClockTime(value: string): string {
  return value.slice(0, 5);
}
