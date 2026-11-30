import { clsx } from "clsx";
import useEmblaCarousel, { type UseEmblaCarouselType } from "embla-carousel-react";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import { useEffect, useRef, type KeyboardEvent } from "react";

import { ATTENDANCES, type Attendance } from "@/shared/lib/attendance";

import styles from "./Calendar.module.css";

type EmblaCarouselType = NonNullable<UseEmblaCarouselType[1]>;

interface StatusWheelProps {
  value: Attendance;
  locked: boolean;
  onChange: (value: Attendance) => void;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Turning it like an alarm picker only chooses; the save button below commits the change.
export function StatusWheel({ value, locked, onChange }: StatusWheelProps) {
  const index = Math.max(
    0,
    ATTENDANCES.findIndex((attendance) => attendance.value === value),
  );
  const [viewportRef, emblaApi] = useEmblaCarousel(
    { axis: "y", align: "center", containScroll: false, startIndex: index, watchDrag: !locked, duration: 20 },
    [WheelGesturesPlugin({ forceWheelAxis: "y" })],
  );
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (!emblaApi) return;
    const paint = (api: EmblaCarouselType) => {
      const position = api.scrollProgress() * (ATTENDANCES.length - 1);
      itemRefs.current.forEach((item, itemIndex) => {
        if (!item) return;
        const distance = itemIndex - position;
        const reach = Math.min(Math.abs(distance), 3);
        item.style.transform = `rotateX(${Math.max(-70, Math.min(70, -distance * 22))}deg) scale(${1 - reach * 0.1})`;
        item.style.opacity = String(Math.max(0.15, 1 - reach * 0.32));
      });
    };
    const select = (api: EmblaCarouselType) => {
      const chosen = ATTENDANCES[api.selectedScrollSnap()];
      if (chosen) onChangeRef.current(chosen.value);
    };
    emblaApi.on("scroll", paint).on("reInit", paint).on("select", select);
    paint(emblaApi);
    return () => {
      emblaApi.off("scroll", paint).off("reInit", paint).off("select", select);
    };
  }, [emblaApi]);

  // A different day was opened: jump straight to its saved status.
  useEffect(() => {
    if (emblaApi && emblaApi.selectedScrollSnap() !== index) emblaApi.scrollTo(index, true);
  }, [emblaApi, index]);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!emblaApi || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    event.preventDefault();
    emblaApi.scrollTo(emblaApi.selectedScrollSnap() + (event.key === "ArrowUp" ? -1 : 1), reducedMotion());
  };

  return (
    <div className={clsx(styles.wheelWrap, locked && styles.wheelLocked)}>
      <span className={styles.wheelBand} aria-hidden="true" />
      <div
        className={styles.wheel}
        ref={viewportRef}
        role="listbox"
        aria-label="근무 상태 · 모든 활동 공통"
        aria-disabled={locked}
        tabIndex={locked ? -1 : 0}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.wheelTrack}>
          {ATTENDANCES.map((attendance, itemIndex) => (
            <button
              key={attendance.value}
              ref={(element) => {
                itemRefs.current[itemIndex] = element;
              }}
              type="button"
              role="option"
              aria-selected={attendance.value === value}
              className={styles.wheelItem}
              tabIndex={-1}
              disabled={locked}
              onClick={() => emblaApi?.scrollTo(itemIndex, reducedMotion())}
            >
              {attendance.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
