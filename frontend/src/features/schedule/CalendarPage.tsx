import { useSuspenseQuery } from "@tanstack/react-query";

import { scheduleQueryOptions } from "./api";
import { CalendarFrame } from "./CalendarFrame";
import { DayView } from "./DayView";
import { getMyMark } from "./marks";

interface CalendarPageProps {
  openDate: string | undefined;
  onOpenDate: (date: string | undefined) => void;
}

export function CalendarPage({ openDate, onOpenDate }: CalendarPageProps) {
  const { data: months } = useSuspenseQuery(scheduleQueryOptions);
  return (
    <CalendarFrame
      title="내 일정"
      section="캘린더"
      months={months}
      openDate={openDate}
      onOpenDate={onOpenDate}
      getMark={getMyMark}
      renderDay={(day) => <DayView {...day} />}
    />
  );
}
