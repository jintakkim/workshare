import type { components } from "@/shared/api";

export type Attendance = components["schemas"]["DayCell"]["attendance"];

// Labels and order match the server's Attendance enum; the status wheel lists them in this order.
// "partial" marks the kinds that take only part of the day, drawn lighter in calendars.
export const ATTENDANCES: readonly { value: Attendance; label: string; partial: boolean }[] = [
  { value: "WORK", label: "정상 출근", partial: false },
  { value: "MORNING_HALF_DAY", label: "오전 반차", partial: true },
  { value: "AFTERNOON_HALF_DAY", label: "오후 반차", partial: true },
  { value: "HOURLY_LEAVE", label: "시간 연차", partial: true },
  { value: "VACATION", label: "연차", partial: false },
  { value: "SICK_LEAVE", label: "병가", partial: false },
  { value: "SPECIAL_LEAVE", label: "특별휴가", partial: false },
  { value: "OFFICIAL_LEAVE", label: "공가", partial: false },
  { value: "TRAINING", label: "교육·훈련", partial: false },
];

// Hourly leave is picked in whole hours inside the working day, 09:00 to 18:00.
export const LEAVE_HOURS: readonly number[] = Array.from({ length: 10 }, (_, index) => 9 + index);

const byValue = new Map(ATTENDANCES.map((attendance) => [attendance.value, attendance]));

export interface LeaveHours {
  leaveStart?: string | null;
  leaveEnd?: string | null;
}

// What a save sends: hourly leave carries "HH:00" times, every other status sends null for both.
export interface LeaveChoice {
  attendance: Attendance;
  leaveStart: string | null;
  leaveEnd: string | null;
}

export function getAttendanceLabel(attendance: Attendance): string {
  return byValue.get(attendance)?.label ?? attendance;
}

export function isHalfDay(attendance: Attendance): boolean {
  return byValue.get(attendance)?.partial ?? false;
}

// The server sends times as "10:00:00"; people read them as "10:00".
export function formatLeaveTime(time: string): string {
  return time.slice(0, 5);
}

export function toLeaveTime(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function getLeaveLabel(attendance: Attendance, hours: LeaveHours): string {
  if (attendance === "HOURLY_LEAVE" && hours.leaveStart && hours.leaveEnd) {
    return `${getAttendanceLabel(attendance)} ${formatLeaveTime(hours.leaveStart)}~${formatLeaveTime(hours.leaveEnd)}`;
  }
  return getAttendanceLabel(attendance);
}

// Calendar cells have room for a word or two, so hourly leave shows just its hours.
export function getLeaveMark(attendance: Attendance, hours: LeaveHours): string {
  if (attendance === "HOURLY_LEAVE" && hours.leaveStart && hours.leaveEnd) {
    return `${Number(hours.leaveStart.slice(0, 2))}~${Number(hours.leaveEnd.slice(0, 2))}시`;
  }
  return getAttendanceLabel(attendance);
}
