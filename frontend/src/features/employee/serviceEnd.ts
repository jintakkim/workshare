import { addMonths, subDays } from "date-fns";

import { parseIsoDate, toIsoDate } from "@/shared/lib/dates";

const SOCIAL_SERVICE_MONTHS = 21;

// Matches the server: the day before the 21-month anniversary, or the month's last day when that month has no such date.
export function calculateServiceEndDate(serviceStartDate: string): string {
  const start = parseIsoDate(serviceStartDate);
  const anniversary = addMonths(start, SOCIAL_SERVICE_MONTHS);
  const clamped = anniversary.getDate() !== start.getDate();
  return toIsoDate(clamped ? anniversary : subDays(anniversary, 1));
}
