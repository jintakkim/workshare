import type { components } from "@/shared/api";

export type Attendance = components["schemas"]["DayCell"]["attendance"];

// Labels and order match the server's Attendance enum; the status wheel lists them in this order.
export const ATTENDANCES: readonly { value: Attendance; label: string; halfDay: boolean }[] = [
  { value: "WORK", label: "정상 출근", halfDay: false },
  { value: "MORNING_HALF_DAY", label: "오전 반차", halfDay: true },
  { value: "AFTERNOON_HALF_DAY", label: "오후 반차", halfDay: true },
  { value: "VACATION", label: "연차", halfDay: false },
  { value: "SICK_LEAVE", label: "병가", halfDay: false },
  { value: "SPECIAL_LEAVE", label: "특별휴가", halfDay: false },
  { value: "OFFICIAL_LEAVE", label: "공가", halfDay: false },
  { value: "TRAINING", label: "교육·훈련", halfDay: false },
];

const byValue = new Map(ATTENDANCES.map((attendance) => [attendance.value, attendance]));

export function getAttendanceLabel(attendance: Attendance): string {
  return byValue.get(attendance)?.label ?? attendance;
}

export function isHalfDay(attendance: Attendance): boolean {
  return byValue.get(attendance)?.halfDay ?? false;
}
