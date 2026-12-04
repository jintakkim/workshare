import { useQuery, useSuspenseQueries } from "@tanstack/react-query";
import { clsx } from "clsx";

import { getLeaveLabel, isPartialDay } from "@/shared/lib/attendance";
import { formatDayLabel, parseIsoDate, type IsoDate } from "@/shared/lib/dates";
import { AppLink } from "@/shared/ui/AppLink";
import { Avatar } from "@/shared/ui/Avatar";

import { teamScheduleQueryOptions, type TeamMonth } from "./api";
import styles from "./Calendar.module.css";
import { CalendarFrame, type OpenedDay } from "./CalendarFrame";
import { getOffDayNote, getTeamMark, getTeamMonthStarts, type TeamCell } from "./marks";
import type { CalendarMonth } from "./MonthView";
import teamStyles from "./TeamSchedulePage.module.css";
import { WeekStrip } from "./WeekStrip";

function toCalendarMonth(month: TeamMonth): CalendarMonth<TeamCell> {
  const cells = month.days
    .filter((day) => day.inMonth)
    .map((day) => ({
      date: day.date,
      today: day.today,
      off: day.off,
      holiday: day.holiday,
      leaveCount: day.leaveCount,
    }));
  return { month: month.month, leadingBlanks: cells[0] ? parseIsoDate(cells[0].date).getDay() : 0, cells };
}

interface TeamSchedulePageProps {
  today: IsoDate;
  openDate: IsoDate | undefined;
  onOpenDate: (date: IsoDate | undefined) => void;
}

export function TeamSchedulePage({ today, openDate, onOpenDate }: TeamSchedulePageProps) {
  const months = useSuspenseQueries({
    queries: getTeamMonthStarts(today).map((start) => teamScheduleQueryOptions(start)),
    combine: (results) => results.map((result) => toCalendarMonth(result.data)),
  });

  return (
    <CalendarFrame
      title="전체 일정"
      months={months}
      openDate={openDate}
      onOpenDate={onOpenDate}
      getMark={getTeamMark}
      renderDay={(day) => <TeamDayView {...day} />}
    />
  );
}

function TeamDayView({ cell, cellsByDate, onOpen, onClose }: OpenedDay<TeamCell>) {
  // While the next day loads, the last one stays on screen so the list does not blink empty.
  const { data, isPlaceholderData } = useQuery({
    ...teamScheduleQueryOptions(cell.date),
    placeholderData: (previous) => previous,
  });
  const leaves = data?.selectedLeaves;

  return (
    <section className={styles.dayView} aria-labelledby="team-day-title">
      <WeekStrip date={cell.date} cellsByDate={cellsByDate} getMark={getTeamMark} onOpen={onOpen} onClose={onClose} />
      <div className={clsx(styles.sheet, isPlaceholderData && teamStyles.loading)} aria-busy={isPlaceholderData}>
        <div className={teamStyles.detailHeading}>
          <h2 id="team-day-title">{formatDayLabel(cell.date)}</h2>
          {leaves && !cell.off && <span className={teamStyles.total}>{leaves.length}명</span>}
        </div>
        {cell.off && <p className={styles.dayNote}>{getOffDayNote(cell.holiday)}</p>}
        {!cell.off && leaves?.length === 0 && <p className={teamStyles.empty}>등록된 휴가나 반차가 없어요.</p>}
        {leaves !== undefined && leaves.length > 0 && (
          <ul className={teamStyles.leaves}>
            {leaves.map((leave) => (
              <li key={leave.employeeId}>
                <AppLink className={teamStyles.member} href={`/employees/${leave.employeeId}`}>
                  <Avatar employeeId={leave.employeeId} name={leave.employeeName} photoVersion={leave.photoVersion} />
                  <span className={teamStyles.memberName}>{leave.employeeName}</span>
                  <span className={clsx(teamStyles.badge, isPartialDay(leave.attendance, leave) && teamStyles.half)}>
                    {getLeaveLabel(leave.attendance, leave)}
                  </span>
                </AppLink>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
