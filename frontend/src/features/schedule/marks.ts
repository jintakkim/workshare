import { getLeaveMark, isPartialDay } from "@/shared/lib/attendance";
import { parseIsoDate, toIsoDate, type IsoDate } from "@/shared/lib/dates";

import type { DayCell } from "./api";
import type { CalendarCell, DayMark } from "./DayCellButton";

export function getMyMark(cell: DayCell): DayMark | undefined {
  if (cell.attendance === "WORK") return undefined;
  return { text: getLeaveMark(cell.attendance, cell), half: isPartialDay(cell.attendance, cell) };
}

// The same stretch the staff calendar covers: three months back and three ahead of this month.
const MONTHS_AROUND = 3;

export interface TeamCell extends CalendarCell {
  holiday: string | null;
  leaveCount: number;
}

// A day off says why: the weekend, a named public holiday, or a day the centre itself closes.
export function getOffDayNote(holiday: string | null): string {
  if (holiday === null) return "토·일요일은 쉬는 날이에요.";
  return holiday ? `${holiday}이라 쉬는 날이에요.` : "복지관 휴일이에요.";
}

export function getTeamMonthStarts(today: IsoDate): IsoDate[] {
  const date = parseIsoDate(today);
  return Array.from({ length: MONTHS_AROUND * 2 + 1 }, (_, index) =>
    toIsoDate(new Date(date.getFullYear(), date.getMonth() - MONTHS_AROUND + index, 1)),
  );
}

export function getTeamMark(cell: TeamCell): DayMark | undefined {
  if (cell.leaveCount === 0) return undefined;
  return { text: `${cell.leaveCount}명`, description: `휴가 ${cell.leaveCount}명` };
}
