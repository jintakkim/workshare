import useEmblaCarousel, { type UseEmblaCarouselType } from "embla-carousel-react";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import { useCallback, useEffect, useRef } from "react";

interface DateWheelOptions {
  count: number;
  startIndex: number;
  // The day the wheel came to rest on.
  onSelect: (index: number) => void;
  // While a person turns the wheel: the fractional day under the middle, for the page below to follow.
  onFollow: (position: number) => void;
  onRelease: () => void;
}

type EmblaCarouselType = NonNullable<UseEmblaCarouselType[1]>;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The middle day is largest and in front; the others shrink, fade and tilt away like a drum.
function paintSlides(slides: (HTMLElement | null)[], position: number) {
  slides.forEach((slide, index) => {
    if (!slide) return;
    const distance = index - position;
    const reach = Math.min(Math.abs(distance), 4);
    const pull = -Math.sign(distance) * reach * reach * 4;
    const tilt = Math.max(-60, Math.min(60, -distance * 24));
    slide.style.transform = `translateX(${pull}px) rotateY(${tilt}deg) scale(${1 - Math.min(reach, 3) * 0.2})`;
    slide.style.opacity = String(Math.max(0.1, 1 - reach * 0.32));
  });
}

export function useDateWheel({ count, startIndex, onSelect, onFollow, onRelease }: DateWheelOptions) {
  const [viewportRef, emblaApi] = useEmblaCarousel(
    { align: "center", containScroll: false, startIndex, duration: 22 },
    [WheelGesturesPlugin({ forceWheelAxis: "x" })],
  );
  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  const callbacks = useRef({ onSelect, onFollow, onRelease });
  useEffect(() => {
    callbacks.current = { onSelect, onFollow, onRelease };
  });

  useEffect(() => {
    if (!emblaApi) return;
    let userDriven = false;
    const getPosition = (api: EmblaCarouselType) => api.scrollProgress() * (count - 1);
    const paint = (api: EmblaCarouselType) => {
      const position = getPosition(api);
      paintSlides(slideRefs.current, position);
      if (userDriven) callbacks.current.onFollow(position);
    };
    const press = () => {
      userDriven = true;
    };
    const select = (api: EmblaCarouselType) => {
      callbacks.current.onSelect(api.selectedScrollSnap());
    };
    const settle = () => {
      if (userDriven) callbacks.current.onRelease();
      userDriven = false;
    };
    emblaApi.on("scroll", paint).on("reInit", paint).on("pointerDown", press).on("select", select).on("settle", settle);
    paint(emblaApi);
    return () => {
      emblaApi
        .off("scroll", paint)
        .off("reInit", paint)
        .off("pointerDown", press)
        .off("select", select)
        .off("settle", settle);
    };
  }, [emblaApi, count]);

  const scrollTo = useCallback(
    (index: number) => {
      emblaApi?.scrollTo(Math.max(0, Math.min(count - 1, index)), reducedMotion());
    },
    [emblaApi, count],
  );

  const setSlideRef = useCallback(
    (index: number) => (element: HTMLElement | null) => {
      slideRefs.current[index] = element;
    },
    [],
  );

  return { viewportRef, setSlideRef, scrollTo };
}
