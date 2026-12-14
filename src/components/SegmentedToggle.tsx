import {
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
  options: readonly [SegmentedToggleOption<T>, SegmentedToggleOption<T>];
  ariaLabel: string;
  size?: 'sm' | 'md';
  variant?: 'tabs' | 'group';
}

interface DragSession {
  pointerId: number;
  startX: number;
  trackLeft: number;
  trackWidth: number;
  startIndex: 0 | 1;
  startedOnActive: boolean;
  hasCaptured: boolean;
  isDragging: boolean;
  latestProgress: number;
}

function clamp(num: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, num));
}

/**
 * 2-option frosted glass segmented toggle supporting click, keyboard arrows,
 * and click-hold-and-slide pointer dragging between options.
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
  const tabRefs = useRef<[HTMLButtonElement | null, HTMLButtonElement | null]>([
    null,
    null,
  ]);
  const dragRef = useRef<DragSession | null>(null);
  const suppressNextClickRef = useRef(false);

  const [isPressing, setIsPressing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragProgress, setDragProgress] = useState<number | null>(null);

  const activeIndex: 0 | 1 = value === options[1].value ? 1 : 0;
  const thumbProgress = dragProgress !== null ? dragProgress : activeIndex;
  const previewValue =
    dragProgress !== null
      ? dragProgress >= 0.5
        ? options[1].value
        : options[0].value
      : value;

  const resetInteraction = (pointerId?: number) => {
    if (pointerId !== undefined && trackRef.current?.hasPointerCapture?.(pointerId)) {
      try {
        trackRef.current.releasePointerCapture(pointerId);
      } catch {
        // Ignore if pointer capture already ended
      }
    }
    dragRef.current = null;
    setIsPressing(false);
    setIsDragging(false);
    setDragProgress(null);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;

    const rect = track.getBoundingClientRect();
    const halfWidth = rect.width / 2;
    const pointerInRightHalf = halfWidth > 0 && e.clientX - rect.left >= halfWidth;
    const startedOnActive =
      (activeIndex === 0 && !pointerInRightHalf) ||
      (activeIndex === 1 && pointerInRightHalf);

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      trackLeft: rect.left,
      trackWidth: rect.width,
      startIndex: activeIndex,
      startedOnActive,
      hasCaptured: false,
      isDragging: false,
      latestProgress: activeIndex,
    };
    setIsPressing(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const session = dragRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    const deltaX = e.clientX - session.startX;
    if (!session.isDragging && Math.abs(deltaX) < 4) return;
    if (session.trackWidth <= 0) return;

    if (!session.isDragging) {
      session.isDragging = true;
      setIsDragging(true);
      if (!session.hasCaptured) {
        try {
          trackRef.current?.setPointerCapture?.(e.pointerId);
          session.hasCaptured = true;
        } catch {
          // Synthetic pointer events in tests may not support pointer capture
        }
      }
    }

    const halfWidth = session.trackWidth / 2;
    const nextProgress = session.startedOnActive
      ? clamp(session.startIndex + deltaX / halfWidth, 0, 1)
      : clamp((e.clientX - session.trackLeft - halfWidth / 2) / halfWidth, 0, 1);

    session.latestProgress = nextProgress;
    setDragProgress(nextProgress);
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>) => {
    const session = dragRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    if (session.isDragging) {
      const targetOption =
        session.latestProgress >= 0.5 ? options[1] : options[0];
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);
      if (targetOption.value !== value) {
        onChange(targetOption.value);
      }
    }

    resetInteraction(e.pointerId);
  };

  const handleLostPointerCapture = () => {
    if (dragRef.current) {
      resetInteraction();
    }
  };

  const handleTabClick = (optionValue: T) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (optionValue !== value) {
      onChange(optionValue);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const nextIndex: 0 | 1 = e.key === 'ArrowRight' ? 1 : 0;
    const targetOption = options[nextIndex];
    if (targetOption.value !== value) {
      onChange(targetOption.value);
    }
    tabRefs.current[nextIndex]?.focus();
  };

  const thumbScale = isDragging ? 0.98 : isPressing ? 0.97 : 1;
  const isSmall = size === 'sm';
  const isTabs = variant === 'tabs';

  return (
    <div
      ref={trackRef}
      role={isTabs ? 'tablist' : 'group'}
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={handleLostPointerCapture}
      onKeyDown={handleKeyDown}
      className={`icab-glass-toggle-track relative inline-grid touch-none select-none grid-cols-2 rounded-full ${
        isSmall ? 'p-0.5' : 'p-1'
      }`}
    >
      {/* Sliding frosted glass lens */}
      <span
        aria-hidden="true"
        style={{
          transform: `translateX(${thumbProgress * 100}%) scale(${thumbScale})`,
        }}
        className={`icab-glass-toggle-thumb pointer-events-none absolute rounded-full ${
          isSmall
            ? 'inset-y-0.5 left-0.5 w-[calc(50%-2px)]'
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
              tabRefs.current[idx as 0 | 1] = el;
            }}
            type="button"
            role={isTabs ? 'tab' : undefined}
            aria-selected={isTabs ? isSelected : undefined}
            aria-pressed={isTabs ? undefined : isSelected}
            onClick={() => handleTabClick(option.value)}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full transition-colors duration-150 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              isSmall
                ? 'px-3.5 py-1 text-[11px] sm:text-xs'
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
            <span>{option.label}</span>
            {option.badge !== undefined && (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[11px] font-semibold transition-colors duration-150 ${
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
