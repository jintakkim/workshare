import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useGesture } from "@use-gesture/react";
import { clsx } from "clsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { todayQueryOptions } from "@/features/today/today";
import { formatClockTime, formatDayLabel, shiftIsoDate, type IsoDate } from "@/shared/lib/dates";
import { PageHeading } from "@/shared/ui/PageHeading";

import { dayQueryOptions } from "./api";
import { AlertsDialog } from "./AlertsDialog";
import { DateWheel } from "./DateWheel";
import { DayContent } from "./DayContent";
import styles from "./SharingShopPage.module.css";
import { useDateWheel } from "./useDateWheel";

const DAYS_AROUND_TODAY = 15;
const SWIPE_DISTANCE = 70;
const TRACKPAD_DISTANCE = 90;

interface SharingShopPageProps {
  me: number | null;
  initialDate: IsoDate | undefined;
  onDateChange: (date: IsoDate, isToday: boolean) => void;
  canEditShifts?: boolean;
}

export function SharingShopPage({ me, initialDate, onDateChange, canEditShifts = false }: SharingShopPageProps) {
  const queryClient = useQueryClient();
  const { data: today } = useSuspenseQuery(todayQueryOptions);
  const dates = useMemo(
    () =>
      Array.from({ length: DAYS_AROUND_TODAY * 2 + 1 }, (_, offset) =>
        shiftIsoDate(today.date, offset - DAYS_AROUND_TODAY),
      ),
    [today.date],
  );
  const todayIndex = DAYS_AROUND_TODAY;
  const startIndex = Math.max(0, initialDate === undefined ? todayIndex : dates.indexOf(initialDate));

  // The selected day is where the wheel rests; the shown day is the page under it, which changes mid-turn.
  const [activeIndex, setActiveIndex] = useState(startIndex);
  const [shownIndex, setShownIndex] = useState(startIndex);
  // A page the wheel already turned into view only settles; a day picked by tap or key slides in fresh.
  const [entrance, setEntrance] = useState({ key: 0, direction: "next" as "next" | "prev" });
  const contentRef = useRef<HTMLDivElement>(null);

  const prefetch = useCallback(
    (index: number) => {
      const date = dates[index];
      // A neighbour that fails to load shows its own error once it is in view.
      if (date !== undefined) queryClient.query(dayQueryOptions(date)).catch(() => undefined);
    },
    [dates, queryClient],
  );

  const moveContent = (offset: number, dragging: boolean) => {
    const content = contentRef.current;
    if (!content) return;
    content.classList.toggle(styles.dragging ?? "", dragging);
    content.style.transform = offset === 0 ? "" : `translateX(${offset}px)`;
    content.style.opacity =
      offset === 0 ? "" : String(Math.max(0, 1 - Math.abs(offset) / (content.clientWidth * 0.65)));
  };

  const wheel = useDateWheel({
    count: dates.length,
    startIndex,
    onSelect: (index) => {
      if (index !== shownIndex)
        setEntrance((current) => ({ key: current.key + 1, direction: index > activeIndex ? "next" : "prev" }));
      setActiveIndex(index);
      setShownIndex(index);
      moveContent(0, false);
    },
    // Turning the wheel turns the page with it: it slides out, swaps to the next day halfway, and slides in.
    onFollow: (position) => {
      const nearest = Math.max(0, Math.min(dates.length - 1, Math.round(position)));
      if (nearest !== shownIndex) {
        setShownIndex(nearest);
        prefetch(nearest - 1);
        prefetch(nearest + 1);
      }
      moveContent((nearest - position) * (contentRef.current?.clientWidth ?? 0) * 0.9, true);
    },
    onRelease: () => {
      moveContent(0, false);
    },
  });

  const activeDate = dates[activeIndex] ?? today.date;
  const shownDate = dates[shownIndex] ?? today.date;
  useEffect(() => {
    onDateChange(activeDate, activeIndex === todayIndex);
    prefetch(activeIndex - 1);
    prefetch(activeIndex + 1);
  }, [activeDate, activeIndex, todayIndex, onDateChange, prefetch]);

  // Dragging the page itself sideways moves one day, like turning a page; a trackpad swipe does the same.
  const trackpad = useRef({ distance: 0, locked: false });
  const bind = useGesture(
    {
      onDrag: ({ movement: [dx], last, tap }) => {
        if (tap) return;
        const step = dx < 0 ? 1 : -1;
        const canMove = activeIndex + step >= 0 && activeIndex + step < dates.length;
        if (!last) {
          moveContent(canMove ? dx : dx / 4, true);
          return;
        }
        if (Math.abs(dx) > SWIPE_DISTANCE && canMove) wheel.scrollTo(activeIndex + step);
        else moveContent(0, false);
      },
      onWheel: ({ delta: [dx, dy], last }) => {
        const state = trackpad.current;
        if (last) {
          state.distance = 0;
          state.locked = false;
          return;
        }
        if (Math.abs(dx) <= Math.abs(dy) || state.locked) return;
        state.distance += dx;
        if (Math.abs(state.distance) > TRACKPAD_DISTANCE) {
          state.locked = true;
          wheel.scrollTo(activeIndex + (state.distance > 0 ? 1 : -1));
        }
      },
    },
    { drag: { axis: "x", filterTaps: true, pointer: { capture: false } }, wheel: { axis: "x" } },
  );

  const shownDay = useQuery({ ...dayQueryOptions(shownDate), enabled: false });
  const warnings = shownDay.data?.phase === "OFF" ? [] : (shownDay.data?.warnings ?? []);

  return (
    <div className={styles.page}>
      <PageHeading title="나눔가게" section="배정">
        <div className={styles.dateRow}>
          <div className={styles.dateTitle}>
            <h2 aria-live="polite">{formatDayLabel(shownDate)}</h2>
            <AlertsDialog warnings={warnings} />
          </div>
          {activeIndex !== todayIndex && (
            <button
              type="button"
              className={clsx(styles.today, activeIndex < todayIndex && styles.todayAhead)}
              onClick={() => {
                wheel.scrollTo(todayIndex);
              }}
            >
              오늘로
            </button>
          )}
        </div>
      </PageHeading>
      <DateWheel
        dates={dates}
        activeIndex={activeIndex}
        viewportRef={wheel.viewportRef}
        setSlideRef={wheel.setSlideRef}
        onPick={wheel.scrollTo}
      />
      <div
        {...bind()}
        ref={contentRef}
        key={entrance.key}
        className={clsx(styles.content, entrance.key > 0 && styles.entering)}
        data-direction={entrance.direction}
      >
        <DayContent
          date={shownDate}
          me={me}
          resultTime={formatClockTime(today.allocationResultTime)}
          canEditShifts={canEditShifts}
        />
      </div>
    </div>
  );
}
