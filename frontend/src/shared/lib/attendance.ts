import type { components } from "@/shared/api";

export type Attendance = components["schemas"]["DayCell"]["attendance"];

// Labels and order match the server's Attendance enum; the status wheel lists them in this order.
// "halfDay" kinds take part of the day; "hourly" kinds can also be taken for some hours instead of the whole day.
export const ATTENDANCES: readonly { value: Attendance; label: string; halfDay: boolean; hourly: boolean }[] = [
  { value: "WORK", label: "정상 출근", halfDay: false, hourly: false },
  { value: "MORNING_HALF_DAY", label: "오전 반차", halfDay: true, hourly: false },
  { value: "AFTERNOON_HALF_DAY", label: "오후 반차", halfDay: true, hourly: false },
  { value: "VACATION", label: "연차", halfDay: false, hourly: true },
  { value: "SICK_LEAVE", label: "병가", halfDay: false, hourly: true },
  { value: "SPECIAL_LEAVE", label: "특별휴가", halfDay: false, hourly: false },
  { value: "OFFICIAL_LEAVE", label: "공가", halfDay: false, hourly: false },
  { value: "TRAINING", label: "교육·훈련", halfDay: false, hourly: false },
];

// Leave by the hour is picked in whole hours inside the working day, 09:00 to 18:00.
export const LEAVE_HOURS: readonly number[] = Array.from({ length: 10 }, (_, index) => 9 + index);

const byValue = new Map(ATTENDANCES.map((attendance) => [attendance.value, attendance]));

export interface LeaveHours {
  leaveStart?: string | null;
  leaveEnd?: string | null;
}

// What a save sends: leave taken by the hour carries "HH:00" times, a whole day sends null for both.
export interface LeaveChoice {
  attendance: Attendance;
  leaveStart: string | null;
  leaveEnd: string | null;
}

export function getAttendanceLabel(attendance: Attendance): string {
  return byValue.get(attendance)?.label ?? attendance;
}

export function canTakeByHours(attendance: Attendance): boolean {
  return byValue.get(attendance)?.hourly ?? false;
}

function hasHours(hours: LeaveHours): hours is { leaveStart: string; leaveEnd: string } {
  return Boolean(hours.leaveStart && hours.leaveEnd);
}

// Half days and leave taken by the hour leave part of the day free, so calendars draw them lighter.
export function isPartialDay(attendance: Attendance, hours: LeaveHours): boolean {
  return hasHours(hours) || (byValue.get(attendance)?.halfDay ?? false);
}

// The server sends times as "10:00:00"; people read them as "10:00".
export function formatLeaveTime(time: string): string {
  return time.slice(0, 5);
}

export function toLeaveTime(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function getLeaveKindLabel(attendance: Attendance, byHours: boolean): string {
  return byHours ? `시간 ${getAttendanceLabel(attendance)}` : getAttendanceLabel(attendance);
}

export function getLeaveLabel(attendance: Attendance, hours: LeaveHours): string {
  if (hasHours(hours)) {
    return `${getLeaveKindLabel(attendance, true)} ${formatLeaveTime(hours.leaveStart)}~${formatLeaveTime(hours.leaveEnd)}`;
  }
  return getAttendanceLabel(attendance);
}

// Calendar cells have room for a word or two, so hourly leave shows just its hours.
export function getLeaveMark(attendance: Attendance, hours: LeaveHours): string {
  if (hasHours(hours)) {
    return `${Number(hours.leaveStart.slice(0, 2))}~${Number(hours.leaveEnd.slice(0, 2))}시`;
  }
  return getAttendanceLabel(attendance);
}
