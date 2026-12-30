import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

export interface SegmentedToggleOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  badge?: number | string;
}

export interface SegmentedToggleProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options:
    | readonly [SegmentedToggleOption<T>, SegmentedToggleOption<T>]
    | readonly [
        SegmentedToggleOption<T>,
        SegmentedToggleOption<T>,
        SegmentedToggleOption<T>,
      ];
  ariaLabel: string;
  size?: 'sm' | 'md';
  variant?: 'tabs' | 'group';
}

interface DragSession {
  pointerId: number;
  pointerType: string;
  startX: number;
  trackLeft: number;
  trackWidth: number;
  startIndex: number;
  startedOnActive: boolean;
  isDragging: boolean;
  latestProgress: number;
}

function clamp(num: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, num));
}

/**
 * 2- or 3-option frosted glass segmented toggle supporting tap/click, keyboard
 * arrows, and click/touch-hold-and-slide dragging across desktop, iPad, and Android.
 */
export function SegmentedToggle<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  size = 'md',
  variant = 'tabs',
}: SegmentedToggleProps<T>) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dragRef = useRef<DragSession | null>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);
  const lastHandledPointerTimeRef = useRef<number>(0);

  // Keep latest props available to window-level pointer listeners
  const valueRef = useRef(value);
  valueRef.current = value;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [isPressing, setIsPressing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragProgress, setDragProgress] = useState<number | null>(null);

  const optionCount = options.length;
  const maxIndex = optionCount - 1;
  const foundIndex = options.findIndex((opt) => opt.value === value);
  const activeIndex = foundIndex >= 0 ? foundIndex : 0;
  const thumbProgress = dragProgress !== null ? dragProgress : activeIndex;
  const previewIndex = clamp(Math.round(thumbProgress), 0, maxIndex);
  const previewValue = options[previewIndex].value;

  const detachWindowListeners = () => {
    cleanupListenersRef.current?.();
    cleanupListenersRef.current = null;
  };

  const resetInteraction = () => {
    detachWindowListeners();
    dragRef.current = null;
    setIsPressing(false);
    setIsDragging(false);
    setDragProgress(null);
  };

  // Prevent iPadOS Safari / Android Chrome from hijacking touchmove for scroll/rubber-band
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const handleTouchMove = (e: TouchEvent) => {
      if (dragRef.current !== null && e.cancelable) {
        e.preventDefault();
      }
    };

    track.addEventListener('touchmove', handleTouchMove, { passive: false });
    return () => {
      track.removeEventListener('touchmove', handleTouchMove);
      detachWindowListeners();
    };
  }, []);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;

    // Clean up any stale prior session before starting a new one
    detachWindowListeners();

    const rect = track.getBoundingClientRect();
    const segmentWidth = rect.width / optionCount;
    const pointerSegment =
      segmentWidth > 0
        ? clamp(Math.floor((e.clientX - rect.left) / segmentWidth), 0, maxIndex)
        : activeIndex;
    const startedOnActive = pointerSegment === activeIndex;

    dragRef.current = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      trackLeft: rect.left,
      trackWidth: rect.width,
      startIndex: activeIndex,
      startedOnActive,
      isDragging: false,
      latestProgress: activeIndex,
    };
    setIsPressing(true);

    const handleWindowPointerMove = (moveEvent: globalThis.PointerEvent) => {
      const session = dragRef.current;
      if (!session || session.pointerId !== moveEvent.pointerId) return;

      const deltaX = moveEvent.clientX - session.startX;
      const threshold = session.pointerType === 'touch' ? 8 : 6;
      if (!session.isDragging && Math.abs(deltaX) < threshold) return;
      if (session.trackWidth <= 0) return;

      if (!session.isDragging) {
        session.isDragging = true;
        setIsDragging(true);
      }

      const count = optionsRef.current.length;
      const maxIdx = count - 1;
      const segmentWidth = session.trackWidth / count;
      const nextProgress = session.startedOnActive
        ? clamp(session.startIndex + deltaX / segmentWidth, 0, maxIdx)
        : clamp(
            (moveEvent.clientX - session.trackLeft - segmentWidth / 2) /
              segmentWidth,
            0,
            maxIdx,
          );

      session.latestProgress = nextProgress;
      setDragProgress(nextProgress);
    };

    const handleWindowPointerEnd = (endEvent: globalThis.PointerEvent) => {
      const session = dragRef.current;
      if (!session || session.pointerId !== endEvent.pointerId) return;

      const currentOptions = optionsRef.current;
      const currentValue = valueRef.current;

      if (session.isDragging) {
        const targetIdx = clamp(
          Math.round(session.latestProgress),
          0,
          currentOptions.length - 1,
        );
        const targetOption = currentOptions[targetIdx];
        lastHandledPointerTimeRef.current = Date.now();
        if (targetOption.value !== currentValue) {
          onChangeRef.current(targetOption.value);
        }
      } else if (
        endEvent.type === 'pointerup' &&
        session.pointerType === 'touch' &&
        session.trackWidth > 0
      ) {
        const liveRect = trackRef.current?.getBoundingClientRect();
        if (liveRect && liveRect.width > 0) {
          const slop = 16;
          const withinBounds =
            endEvent.clientX >= liveRect.left - slop &&
            endEvent.clientX <= liveRect.right + slop &&
            endEvent.clientY >= liveRect.top - slop &&
            endEvent.clientY <= liveRect.bottom + slop;

          if (withinBounds) {
            const targetIdx = clamp(
              Math.floor(
                (endEvent.clientX - liveRect.left) /
                  (liveRect.width / currentOptions.length),
              ),
              0,
              currentOptions.length - 1,
            );
            const targetOption = currentOptions[targetIdx];
            lastHandledPointerTimeRef.current = Date.now();
            if (targetOption.value !== currentValue) {
              onChangeRef.current(targetOption.value);
            }
          }
        }
      }

      resetInteraction();
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerEnd);
    window.addEventListener('pointercancel', handleWindowPointerEnd);

    cleanupListenersRef.current = () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
    };
  };

  const handleTabClick = (optionValue: T) => {
    if (Date.now() - lastHandledPointerTimeRef.current < 450) {
      return;
    }
    if (optionValue !== value) {
      onChange(optionValue);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIndex = Math.min(maxIndex, activeIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      nextIndex = Math.max(0, activeIndex - 1);
    } else if (isTabs && e.key === 'Home') {
      nextIndex = 0;
    } else if (isTabs && e.key === 'End') {
      nextIndex = maxIndex;
    }
    if (nextIndex === null) return;
    e.preventDefault();
    const targetOption = options[nextIndex];
    if (targetOption.value !== value) {
      onChange(targetOption.value);
    }
    tabRefs.current[nextIndex]?.focus();
  };

  const thumbScale = isDragging ? 0.98 : isPressing ? 0.97 : 1;
  const isSmall = size === 'sm';
  const isTabs = variant === 'tabs';
  const isTriple = optionCount === 3;

  return (
    <div
      ref={trackRef}
      role={isTabs ? 'tablist' : 'group'}
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      className={`icab-glass-toggle-track relative inline-grid max-w-full touch-none select-none ${
        isTriple ? 'grid-cols-3' : 'grid-cols-2'
      } rounded-full ${isSmall ? 'p-0.5' : 'p-1'}`}
    >
      {/* Sliding frosted glass lens */}
      <span
        aria-hidden="true"
        style={{
          transform: `translateX(${thumbProgress * 100}%) scale(${thumbScale})`,
        }}
        className={`icab-glass-toggle-thumb pointer-events-none absolute z-[1] rounded-full ${
          isSmall
            ? isTriple
              ? 'inset-y-0.5 left-0.5 w-[calc((100%-4px)/3)]'
              : 'inset-y-0.5 left-0.5 w-[calc(50%-2px)]'
            : isTriple
              ? 'inset-y-1 left-1 w-[calc((100%-8px)/3)]'
              : 'inset-y-1 left-1 w-[calc(50%-4px)]'
        } ${
          isPressing || isDragging ? 'icab-glass-toggle-thumb-active' : ''
        } ${
          isDragging
            ? 'transition-none'
            : 'transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
        }`}
      />

      {options.map((option, idx) => {
        const isSelected = option.value === value;
        const isVisuallyActive = option.value === previewValue;

        return (
          <button
            key={option.value}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role={isTabs ? 'tab' : undefined}
            tabIndex={isTabs ? (isSelected ? 0 : -1) : undefined}
            aria-selected={isTabs ? isSelected : undefined}
            aria-pressed={isTabs ? undefined : isSelected}
            onClick={() => handleTabClick(option.value)}
            className={`relative z-10 inline-flex min-w-0 touch-none select-none items-center justify-center gap-1.5 overflow-hidden text-ellipsis whitespace-nowrap rounded-full transition-colors duration-150 tabular-nums [&>svg]:shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              isSmall
                ? 'px-3.5 py-1 text-[11px] sm:text-xs'
                : isTriple
                  ? 'px-2.5 py-1.5 text-xs sm:px-3 lg:px-4 lg:text-sm xl:px-5'
                  : 'px-5 py-1.5 text-sm'
            } ${
              isSelected
                ? 'cursor-grab active:cursor-grabbing'
                : 'cursor-pointer'
            } ${
              isVisuallyActive
                ? 'font-semibold text-white [text-shadow:0_1px_2px_rgba(0,25,48,0.35)]'
                : 'font-medium text-white/75 hover:text-white'
            }`}
          >
            {option.icon}
            <span className="min-w-0 truncate">{option.label}</span>
            {option.badge !== undefined && (
              <span
                className={`shrink-0 rounded-full px-1.5 py-0.2 text-[11px] font-semibold transition-colors duration-150 ${
                  isVisuallyActive
                    ? 'border border-white/30 bg-white/25 text-white'
                    : 'bg-black/20 text-white/85'
                }`}
              >
                {option.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
