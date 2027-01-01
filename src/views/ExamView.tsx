import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  Calculator,
  ChevronDown,
  ChevronUp,
  Flag,
  Loader2,
  Menu,
  Trash2,
  X,
} from 'lucide-react';
import { AppFooter } from '../components/AppFooter';
import { CalculatorPopover } from '../components/CalculatorPopover';
import { ModalDialog } from '../components/ModalDialog';
import { getMoodleQuestionStatusLabel } from '../components/MoodleQuestionMeta';
import { QuestionCard, getQuestionStatus } from '../components/QuestionCard';
import { ScenarioWorkspace } from '../components/ScenarioWorkspace';
import { SegmentedToggle } from '../components/SegmentedToggle';
import {
  formatHMMSS,
  getRemainingSeconds,
  isExpired,
  isWarningWindow,
} from '../domain/timer';
import type { AnswerValue, AttemptExam, AttemptQuestion } from '../domain/types';

export interface ExamViewProps {
  /** Strictly answer-isolated Exam (stripAnswerSecrets) — never contains answer keys or explanations. */
  exam: AttemptExam;
  durationMinutes: number;
  endsAt: number;
  answers: Record<number, AnswerValue>;
  flaggedIds: number[];
  currentQuestionIndex?: number;
  isRetryAttempt?: boolean;
  isSubmitting?: boolean;
  onChangeQuestionIndex?: (index: number) => void;
  onUpdateAnswer: (questionId: number, answer: AnswerValue) => void;
  onClearAnswer: (questionId: number) => void;
  onToggleFlag: (questionId: number) => void;
  onSubmit: () => void;
  onExpire: () => void;
  onDiscard: () => void;
  onOpenGuide?: () => void;
}

interface IndexedQuestionItem {
  question: AttemptQuestion;
  index: number;
  displayIndex: number;
}

interface NavSectionGroup {
  sectionName: string | null;
  items: IndexedQuestionItem[];
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getQuestionSectionName(question: AttemptQuestion): string {
  const trimmed = question.section?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : 'Other';
}

function formatDeadlineTimestamp(endsAt: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(endsAt));
  } catch {
    return new Date(endsAt).toLocaleString();
  }
}

function scrollToTopInstant(): void {
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

interface ExamTimerPillProps {
  endsAt: number;
  durationMinutes: number;
  onExpire: () => void;
}

/**
 * Isolated wall-clock countdown pill (ADR-0002) so 500ms/1s timer ticks never
 * re-render ExamView, QuestionCard, ScenarioWorkspace, or the Quiz Navigation tiles.
 */
const ExamTimerPill = memo(function ExamTimerPill({
  endsAt,
  durationMinutes,
  onExpire,
}: ExamTimerPillProps) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    getRemainingSeconds(endsAt, Date.now()),
  );
  const hasExpiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    hasExpiredRef.current = false;

    const syncClock = () => {
      const now = Date.now();
      const nextRemaining = getRemainingSeconds(endsAt, now);
      setRemainingSeconds(nextRemaining);

      if (isExpired(endsAt, now) && !hasExpiredRef.current) {
        hasExpiredRef.current = true;
        onExpireRef.current();
      }
    };

    syncClock();
    const timerId = window.setInterval(syncClock, 500);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [endsAt]);

  const inWarning = isWarningWindow(remainingSeconds, durationMinutes);
  const isCritical = remainingSeconds <= 60;

  return (
    <div
      role="timer"
      aria-label="Time remaining"
      aria-live="off"
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border-2 px-2.5 py-0.5 text-[11px] tabular-nums shadow-2xs sm:px-3 sm:py-1 sm:text-[13px] ${
        isCritical
          ? 'border-rose-200 bg-rose-100 font-bold text-[#9E0B0F]'
          : inWarning
            ? 'border-amber-300 bg-amber-100 font-bold text-amber-950'
            : 'border-white bg-white font-semibold text-[#212529]'
      }`}
    >
      <span>Time left {formatHMMSS(remainingSeconds)}</span>
    </div>
  );
});

interface SingleQuestionPaginationProps {
  safeIndex: number;
  totalCount: number;
  isSubmitting?: boolean;
  onGoToQuestion: (index: number) => void;
  onOpenSummary: () => void;
}

function SingleQuestionPagination({
  safeIndex,
  totalCount,
  isSubmitting = false,
  onGoToQuestion,
  onOpenSummary,
}: SingleQuestionPaginationProps) {
  return (
    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#dee2e6] pt-4">
      <button
        type="button"
        disabled={safeIndex === 0 || isSubmitting}
        onClick={() => onGoToQuestion(safeIndex - 1)}
        className="icab-glass-light rounded-full px-4 py-2 text-sm font-medium text-[#212529] transition-all duration-150 hover:-translate-y-px active:translate-y-0 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
      >
        Previous page
      </button>

      {safeIndex < totalCount - 1 ? (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => onGoToQuestion(safeIndex + 1)}
          className="icab-btn-dynamic icab-glass-blue rounded-full px-4 py-2 text-sm font-medium text-white disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
        >
          Next page
        </button>
      ) : (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onOpenSummary}
          className="icab-btn-dynamic icab-glass-blue rounded-full px-4 py-2 text-sm font-medium text-white disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
        >
          Finish attempt ...
        </button>
      )}
    </div>
  );
}

interface FlaggedJumpStripProps {
  flaggedItems: IndexedQuestionItem[];
  compact?: boolean;
  onGoToQuestion: (index: number) => void;
}

function FlaggedJumpStrip({
  flaggedItems,
  compact = false,
  onGoToQuestion,
}: FlaggedJumpStripProps) {
  if (flaggedItems.length === 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      <span className="inline-flex items-center gap-1 font-semibold text-[#9E0B0F]">
        <Flag className="h-3 w-3 fill-[#c9302c] text-[#c9302c]" aria-hidden="true" />
        Flagged:
      </span>
      {flaggedItems.map((item) => (
        <button
          key={item.question.id}
          type="button"
          onClick={() => onGoToQuestion(item.index)}
          aria-label={`Jump to flagged Question ${item.displayIndex}`}
          className="inline-flex items-center rounded-full border border-[#c9302c]/35 bg-[#fff0f0] px-2 py-0.5 text-[11px] font-semibold text-[#9E0B0F] tabular-nums transition-colors hover:border-[#c9302c] hover:bg-[#ffe2e2] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#c9302c]"
        >
          Q{item.displayIndex}
        </button>
      ))}
    </div>
  );
}

interface SingleModeSecondaryBarProps {
  answeredCount: number;
  totalCount: number;
  partialCount: number;
  flaggedItems: IndexedQuestionItem[];
  flaggedSet: Set<number>;
  hasSections: boolean;
  sectionGroups: NavSectionGroup[];
  indexedQuestions: IndexedQuestionItem[];
  onGoToQuestion: (index: number) => void;
  onOpenSummary: () => void;
}

function SingleModeSecondaryBar({
  answeredCount,
  totalCount,
  partialCount,
  flaggedItems,
  flaggedSet,
  hasSections,
  sectionGroups,
  indexedQuestions,
  onGoToQuestion,
  onOpenSummary,
}: SingleModeSecondaryBarProps) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-[#495057]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 tabular-nums">
        <span>
          <span className="font-medium text-[#212529]">{answeredCount}</span> of{' '}
          <span className="font-medium text-[#212529]">{totalCount}</span> saved
          {partialCount > 0 && ` · ${partialCount} incomplete`}
        </span>
        <FlaggedJumpStrip
          flaggedItems={flaggedItems}
          compact
          onGoToQuestion={onGoToQuestion}
        />
      </div>

      <div className="mx-auto sm:mx-0">
        <select
          aria-label="Jump to question"
          value=""
          onChange={(e) => {
            const val = e.target.value;
            if (!val) return;
            if (val === '__summary__') {
              onOpenSummary();
            } else {
              onGoToQuestion(Number(val));
            }
          }}
          className="rounded-[3px] border border-[#ced4da] bg-white px-3 py-1.5 text-base text-[#212529] focus:border-[#0f6cbf] focus:outline-none focus:ring-2 focus:ring-[#0f6cbf]/20 sm:text-sm"
        >
          <option value="">Jump to...</option>
          {hasSections
            ? sectionGroups.map((group, gIdx) => (
                <optgroup
                  key={`${group.sectionName ?? 'group'}-${gIdx}`}
                  label={group.sectionName ?? 'Questions'}
                >
                  {group.items.map(({ question, index, displayIndex }) => (
                    <option key={question.id} value={String(index)}>
                      Question {displayIndex}
                      {flaggedSet.has(question.id) ? ' ⚑ (Flagged)' : ''}
                    </option>
                  ))}
                </optgroup>
              ))
            : indexedQuestions.map(({ question, index, displayIndex }) => (
                <option key={question.id} value={String(index)}>
                  Question {displayIndex}
                  {flaggedSet.has(question.id) ? ' ⚑ (Flagged)' : ''}
                </option>
              ))}
          <option value="__summary__">Summary of attempt</option>
        </select>
      </div>
    </div>
  );
}

export function ExamView({
  exam,
  durationMinutes,
  endsAt,
  answers,
  flaggedIds,
  currentQuestionIndex,
  isRetryAttempt,
  isSubmitting = false,
  onChangeQuestionIndex,
  onUpdateAnswer,
  onClearAnswer,
  onToggleFlag,
  onSubmit,
  onExpire,
  onDiscard,
  onOpenGuide,
}: ExamViewProps) {
  const [uncontrolledIndex, setUncontrolledIndex] = useState(0);
  const [browseMode, setBrowseMode] = useState<'single' | 'all'>('single');
  const [selectedSection, setSelectedSection] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'question' | 'summary'>('question');
  const [desktopNavCollapsed, setDesktopNavCollapsed] = useState(false);
  const [pendingScrollId, setPendingScrollId] = useState<number | null>(null);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const [leaveForGuideModalOpen, setLeaveForGuideModalOpen] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  const headerNavTriggerRef = useRef<HTMLButtonElement | null>(null);
  const bottomNavTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobilePaletteTriggerRef = useRef<HTMLElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);
  const mobileDrawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const wasMobilePaletteOpenRef = useRef(false);
  const sectionTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const totalCount = exam.questions.length;
  const maxIndex = Math.max(0, totalCount - 1);
  const rawIndex = currentQuestionIndex ?? uncontrolledIndex;
  const safeIndex = Math.min(Math.max(0, rawIndex), maxIndex);

  const openMobilePalette = useCallback((triggerEl?: HTMLElement | null) => {
    mobilePaletteTriggerRef.current =
      triggerEl ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setMobilePaletteOpen(true);
  }, []);

  const closeMobilePalette = useCallback(() => {
    setMobilePaletteOpen(false);
  }, []);

  // Smooth scroll when jumping to a question in All-questions mode
  useEffect(() => {
    if (pendingScrollId === null) return;
    const target = document.getElementById(`question-${pendingScrollId}`);
    if (target && typeof target.scrollIntoView === 'function') {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
    setPendingScrollId(null);
  }, [pendingScrollId, browseMode, selectedSection, viewMode]);

  // Accessible mobile Quiz Navigation drawer: focus movement, Tab focus trap,
  // Escape close, body scroll lock, and focus restoration to trigger button on close.
  useEffect(() => {
    if (!mobilePaletteOpen) {
      if (wasMobilePaletteOpenRef.current) {
        wasMobilePaletteOpenRef.current = false;
        const trigger = mobilePaletteTriggerRef.current;
        mobilePaletteTriggerRef.current = null;
        if (trigger && trigger.isConnected && typeof trigger.focus === 'function') {
          try {
            trigger.focus({ preventScroll: true });
          } catch {
            trigger.focus();
          }
        }
      }
      return;
    }

    wasMobilePaletteOpenRef.current = true;
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const drawerEl = mobileDrawerRef.current;
    (mobileDrawerCloseRef.current ?? drawerEl)?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobilePaletteOpen(false);
        return;
      }

      if (e.key === 'Tab') {
        const container = mobileDrawerRef.current;
        if (!container) return;
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.tabIndex !== -1);

        if (focusables.length === 0) {
          e.preventDefault();
          container.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (active === first || !container.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !container.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [mobilePaletteOpen]);

  const flaggedSet = useMemo(() => new Set(flaggedIds), [flaggedIds]);

  const indexedQuestions = useMemo<IndexedQuestionItem[]>(
    () =>
      exam.questions.map((question, index) => ({
        question,
        index,
        displayIndex: index + 1,
      })),
    [exam.questions],
  );

  const flaggedItems = useMemo(
    () => indexedQuestions.filter((item) => flaggedSet.has(item.question.id)),
    [indexedQuestions, flaggedSet],
  );

  const { hasSections, sectionGroups, sectionFilterTabs } = useMemo<{
    hasSections: boolean;
    sectionGroups: NavSectionGroup[];
    sectionFilterTabs: Array<{ id: string; label: string; count: number }>;
  }>(() => {
    const distinctNonEmptySections = new Set<string>();
    for (const q of exam.questions) {
      const sec = q.section?.trim();
      if (sec) distinctNonEmptySections.add(sec);
    }

    if (distinctNonEmptySections.size < 2) {
      return {
        hasSections: false,
        sectionGroups: [{ sectionName: null, items: indexedQuestions }],
        sectionFilterTabs: [],
      };
    }

    const groups: NavSectionGroup[] = [];
    const counts = new Map<string, number>();

    for (const item of indexedQuestions) {
      const secName = getQuestionSectionName(item.question);
      counts.set(secName, (counts.get(secName) ?? 0) + 1);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.sectionName === secName) {
        lastGroup.items.push(item);
      } else {
        groups.push({ sectionName: secName, items: [item] });
      }
    }

    return {
      hasSections: true,
      sectionGroups: groups,
      sectionFilterTabs: [
        { id: 'All', label: 'All', count: exam.questions.length },
        ...Array.from(counts.entries()).map(([name, count]) => ({
          id: name,
          label: name,
          count,
        })),
      ],
    };
  }, [exam.questions, indexedQuestions]);

  const effectiveSection =
    hasSections && sectionFilterTabs.some((t) => t.id === selectedSection)
      ? selectedSection
      : 'All';

  const visibleItems = useMemo(() => {
    if (browseMode === 'single') {
      return indexedQuestions[safeIndex] ? [indexedQuestions[safeIndex]] : [];
    }
    if (!hasSections || effectiveSection === 'All') {
      return indexedQuestions;
    }
    return indexedQuestions.filter(
      (item) => getQuestionSectionName(item.question) === effectiveSection,
    );
  }, [browseMode, indexedQuestions, safeIndex, hasSections, effectiveSection]);

  const activeItem = indexedQuestions[safeIndex];

  const isScenarioLayoutActive = useMemo(() => {
    if (viewMode === 'summary') return false;
    if (browseMode === 'single') {
      return activeItem?.question.kind === 'scenario';
    }
    return visibleItems.some((item) => item.question.kind === 'scenario');
  }, [viewMode, browseMode, activeItem, visibleItems]);

  const { answeredCount, partialCount, unansweredCount } = useMemo(() => {
    let answered = 0;
    let partial = 0;
    for (const question of exam.questions) {
      const status = getQuestionStatus(question, answers[question.id]);
      if (status === 'answered') {
        answered += 1;
      } else if (status === 'partial') {
        partial += 1;
      }
    }
    return {
      answeredCount: answered,
      partialCount: partial,
      unansweredCount: totalCount - answered - partial,
    };
  }, [exam.questions, answers, totalCount]);

  const flaggedCount = flaggedIds.length;
  const formattedDeadline = useMemo(() => formatDeadlineTimestamp(endsAt), [endsAt]);
  const containerMaxWidth = isScenarioLayoutActive ? 'max-w-[1600px]' : 'max-w-[1440px]';

  function goToQuestion(index: number) {
    const clamped = Math.min(Math.max(0, index), maxIndex);
    const targetItem = indexedQuestions[clamped];

    setViewMode('question');
    setUncontrolledIndex(clamped);
    onChangeQuestionIndex?.(clamped);
    setMobilePaletteOpen(false);

    if (browseMode === 'all' && targetItem) {
      if (
        hasSections &&
        effectiveSection !== 'All' &&
        getQuestionSectionName(targetItem.question) !== effectiveSection
      ) {
        setSelectedSection('All');
      }
      setPendingScrollId(targetItem.question.id);
    } else {
      scrollToTopInstant();
    }
  }

  function handleChangeBrowseMode(nextMode: 'single' | 'all') {
    setViewMode('question');
    setBrowseMode(nextMode);
    if (nextMode === 'single') {
      scrollToTopInstant();
    }
  }

  function openSummary() {
    setViewMode('summary');
    setMobilePaletteOpen(false);
    scrollToTopInstant();
  }

  function handleSectionTabKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    const count = sectionFilterTabs.length;
    if (count === 0) return;

    const currentIdx = Math.max(
      0,
      sectionFilterTabs.findIndex((t) => t.id === effectiveSection),
    );
    let nextIdx: number | null = null;

    if (e.key === 'ArrowRight') {
      nextIdx = (currentIdx + 1) % count;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (currentIdx - 1 + count) % count;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = count - 1;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      setSelectedSection(sectionFilterTabs[nextIdx].id);
      sectionTabRefs.current[nextIdx]?.focus();
    }
  }

  function renderQuestionTile(item: IndexedQuestionItem, compactHorizontal: boolean) {
    const { question, index, displayIndex } = item;
    const status = getQuestionStatus(question, answers[question.id]);
    const statusLabel = getMoodleQuestionStatusLabel(status);
    const isFlagged = flaggedSet.has(question.id);
    const isCurrent = viewMode === 'question' && index === safeIndex;

    return (
      <button
        key={question.id}
        type="button"
        onClick={() => goToQuestion(index)}
        aria-current={isCurrent ? 'page' : undefined}
        aria-label={`Question ${displayIndex} (${question.subject}) — ${statusLabel}${
          isFlagged ? ', Flagged' : ''
        }`}
        className={`relative flex flex-col overflow-hidden rounded-[3px] bg-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f6cbf] ${
          compactHorizontal ? 'h-[38px] w-[36px] shrink-0' : 'h-[40px] w-full'
        } ${
          isCurrent
            ? isFlagged
              ? 'border-2 border-[#111111] ring-2 ring-[#c9302c]/45'
              : 'border-2 border-[#111111]'
            : isFlagged
              ? 'border border-[#c9302c] hover:border-[#9E0B0F]'
              : 'border border-[#888888] hover:border-[#0f6cbf]'
        }`}
      >
        <span
          className={`flex h-[20px] w-full items-center justify-center text-[12px] font-semibold leading-none tabular-nums ${
            isFlagged ? 'bg-[#fff2f2] text-[#9E0B0F]' : 'bg-white text-[#212529]'
          }`}
        >
          {displayIndex}
        </span>
        <span
          aria-hidden="true"
          className={`flex h-[18px] w-full items-center justify-center ${
            status === 'answered' ? 'bg-[#6c757d]' : 'bg-white'
          }`}
        >
          {status === 'partial' && (
            <span className="text-[9px] leading-none text-[#c9302c]">▲</span>
          )}
        </span>
        {isFlagged && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 h-0 w-0 border-solid border-l-[11px] border-t-[11px] border-l-transparent border-t-[#c9302c]"
          />
        )}
      </button>
    );
  }

  function renderNavLegend() {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#495057] tabular-nums">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-[1px] border border-[#888888] bg-linear-to-b from-white from-50% to-[#6c757d] to-50%" />
          Saved ({answeredCount})
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-[9px] leading-none text-[#c9302c]">▲</span>
          Incomplete ({partialCount})
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 border-solid border-l-[6px] border-t-[6px] border-l-transparent border-t-[#c9302c]" />
          Flagged ({flaggedCount})
        </span>
      </div>
    );
  }

  function renderNavigationContent(horizontal = false) {
    if (horizontal) {
      return (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <h2 className="text-[15px] font-medium text-[#212529]">Quiz navigation</h2>
              {renderNavLegend()}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={openSummary}
                className="text-[13px] font-medium text-[#0f6cbf] hover:underline disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
              >
                Finish attempt ...
              </button>
            </div>

            <button
              type="button"
              aria-expanded={!desktopNavCollapsed}
              onClick={() => setDesktopNavCollapsed((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-[3px] border border-[#ced4da] bg-[#f8f9fa] px-2.5 py-1 text-xs font-medium text-[#212529] hover:bg-[#e9ecef]"
            >
              {desktopNavCollapsed ? (
                <>
                  <span>Show</span>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  <span>Hide</span>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>

          {!desktopNavCollapsed && (
            <div className="mt-2.5 space-y-2.5 border-t border-[#dee2e6] pt-2.5">
              <FlaggedJumpStrip
                flaggedItems={flaggedItems}
                compact
                onGoToQuestion={goToQuestion}
              />
              <div className="flex flex-wrap items-start gap-x-6 gap-y-2.5">
                {sectionGroups.map((group, groupIdx) => (
                  <div key={`${group.sectionName ?? 'all'}-${groupIdx}`}>
                    {group.sectionName && (
                      <h3 className="mb-1 text-[12px] font-semibold text-[#495057]">
                        {group.sectionName}
                      </h3>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {group.items.map((item) => renderQuestionTile(item, true))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div>
        <h2 className="text-[16px] font-normal text-[#212529]">Quiz navigation</h2>

        <div className="mt-2.5 space-y-3">
          {sectionGroups.map((group, groupIdx) => (
            <div key={`${group.sectionName ?? 'all'}-${groupIdx}`}>
              {group.sectionName && (
                <h3 className="mb-1.5 text-[14px] font-medium leading-snug text-[#212529]">
                  {group.sectionName}
                </h3>
              )}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(36px,1fr))] gap-1.5">
                {group.items.map((item) => renderQuestionTile(item, false))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={openSummary}
            className="text-[13px] font-medium text-[#0f6cbf] hover:underline disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
          >
            Finish attempt ...
          </button>
        </div>

        <div className="mt-3 space-y-2.5 border-t border-[#dee2e6] pt-2.5">
          {renderNavLegend()}
          <FlaggedJumpStrip
            flaggedItems={flaggedItems}
            compact
            onGoToQuestion={goToQuestion}
          />
        </div>
      </div>
    );
  }

  function renderQuestionItem(item: IndexedQuestionItem) {
    const { question, displayIndex } = item;
    if (question.kind === 'scenario') {
      return (
        <ScenarioWorkspace
          key={question.id}
          question={question}
          displayIndex={displayIndex}
          examExhibits={exam.exhibits}
          answer={answers[question.id]}
          isFlagged={flaggedSet.has(question.id)}
          onAnswerChange={onUpdateAnswer}
          onClearAnswer={onClearAnswer}
          onToggleFlag={onToggleFlag}
        />
      );
    }
    return (
      <QuestionCard
        key={question.id}
        question={question}
        displayIndex={displayIndex}
        examExhibits={exam.exhibits}
        answer={answers[question.id]}
        isFlagged={flaggedSet.has(question.id)}
        onAnswerChange={onUpdateAnswer}
        onClearAnswer={onClearAnswer}
        onToggleFlag={onToggleFlag}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f4f5f7] pb-[calc(4rem+env(safe-area-inset-bottom))] text-[#212529] lg:pb-0">
      {/* Sticky ICAB Logo Red Top Navbar with Pinned Timer, View Toggle, and Primary Controls */}
      <header className="icab-glass-sticky-red sticky top-0 z-30 border-b-2 border-[#640508] text-white shadow-sm">
        <div
          className={`mx-auto flex flex-wrap items-center gap-x-1.5 gap-y-1.5 px-2.5 py-1.5 sm:gap-x-2 sm:px-4 sm:py-2 md:gap-x-1.5 lg:flex-nowrap lg:gap-x-2 lg:px-5 ${containerMaxWidth}`}
        >
          {/* Mobile Nav Toggle (< lg only; zero layout footprint >= lg) */}
          <button
            ref={headerNavTriggerRef}
            type="button"
            aria-expanded={mobilePaletteOpen}
            onClick={() => openMobilePalette(headerNavTriggerRef.current)}
            aria-label="Open Quiz navigation"
            className="icab-glass-dark order-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white lg:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Compact Exam Title (>= xl only; no empty left box at 1024px–1279px) */}
          <span className="order-1 hidden min-w-0 max-w-[280px] truncate text-xs font-medium text-white/85 xl:mr-auto xl:block">
            {exam.examTitle}
          </span>

          {/* Pinned High-Contrast Timer Pill (isolated state so ticks never re-render ExamView) */}
          <div className="order-2 md:ml-auto xl:ml-0">
            <ExamTimerPill
              endsAt={endsAt}
              durationMinutes={durationMinutes}
              onExpire={onExpire}
            />
          </div>

          {/* Finish Attempt / Submit CTA (Row 1 right on mobile; final right CTA on >= md) */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={
              viewMode === 'summary' ? () => setSubmitModalOpen(true) : openSummary
            }
            className="icab-btn-dynamic icab-glass-blue order-3 ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white disabled:pointer-events-none disabled:opacity-60 sm:px-3.5 sm:py-1.5 sm:text-xs md:order-6 md:ml-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Submitting...</span>
              </>
            ) : viewMode === 'summary' ? (
              'Submit'
            ) : (
              'Finish attempt'
            )}
          </button>

          {/* Row 2 on < md (Display Mode Toggle + Calculator + Discard); inline on >= md */}
          <div className="order-4 flex w-full items-center justify-between gap-1.5 md:contents">
            <div className="md:order-3">
              <SegmentedToggle<'single' | 'all'>
                size="sm"
                variant="group"
                ariaLabel="Question display mode"
                value={browseMode}
                onChange={handleChangeBrowseMode}
                options={[
                  { value: 'single', label: 'One by one' },
                  { value: 'all', label: 'All' },
                ]}
              />
            </div>

            <div className="flex items-center gap-1.5 md:contents">
              <button
                type="button"
                aria-label="Calculator"
                title="Calculator"
                aria-expanded={calculatorOpen}
                onClick={() => setCalculatorOpen((prev) => !prev)}
                className={`icab-btn-dynamic inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full px-2.5 text-[11px] sm:text-xs md:order-4 md:h-auto md:px-3 md:py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  calculatorOpen
                    ? 'icab-glass-tab-active font-semibold text-[#9E0B0F]'
                    : 'icab-glass-dark font-medium text-white'
                }`}
              >
                <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden min-[420px]:inline">Calculator</span>
              </button>

              <button
                type="button"
                aria-label="Discard"
                title="Discard"
                disabled={isSubmitting}
                onClick={() => setDiscardModalOpen(true)}
                className="icab-btn-dynamic icab-glass-dark inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-white disabled:pointer-events-none disabled:opacity-60 sm:text-xs md:order-5 md:h-auto md:px-3 md:py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden min-[420px]:inline">Discard</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className={`mx-auto w-full flex-1 px-3 py-4 sm:px-5 ${containerMaxWidth}`}>
        {/* Submitting Status Banner for Async Server Grading */}
        {isSubmitting && (
          <div
            role="status"
            aria-live="polite"
            className="mb-3 flex items-center gap-2 rounded-[3px] border border-[#b8d4e0] bg-[#edf6fc] px-3.5 py-2.5 text-sm font-medium text-[#004F81]"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            <span>Submitting and grading your attempt...</span>
          </div>
        )}

        {/* ICAB Blue Exam Title Ribbon */}
        <div className="icab-blue-ribbon mb-3 rounded-[3px] px-4 py-2.5 text-white shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-medium text-white sm:text-xl">
              {exam.examTitle}
            </h1>
            {isRetryAttempt && (
              <span className="rounded-[2px] bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
                Retry
              </span>
            )}
          </div>

          <p className="mt-0.5 text-[13px] text-white/85 tabular-nums">
            {exam.subject ? `${exam.subject} · ` : ''}
            {viewMode === 'summary'
              ? 'Attempt summary'
              : browseMode === 'all'
                ? `Showing ${visibleItems.length} of ${totalCount} questions`
                : `Page ${safeIndex + 1} of ${totalCount}`}
          </p>

          {/* Section Filter Tabs in All-Questions Mode */}
          {viewMode === 'question' && browseMode === 'all' && hasSections && (
            <div
              role="tablist"
              aria-label="Filter Questions by Section"
              onKeyDown={handleSectionTabKeyDown}
              className="mt-2.5 flex items-center gap-1.5 overflow-x-auto border-t border-white/20 pt-2.5"
            >
              {sectionFilterTabs.map((tab, tabIdx) => {
                const isActive = effectiveSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      sectionTabRefs.current[tabIdx] = el;
                    }}
                    type="button"
                    role="tab"
                    tabIndex={isActive ? 0 : -1}
                    aria-selected={isActive}
                    onClick={() => setSelectedSection(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      isActive
                        ? 'icab-glass-toggle-thumb font-semibold text-white [text-shadow:0_1px_2px_rgba(0,25,48,0.35)]'
                        : 'icab-glass-dark text-white/90 hover:text-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${
                        isActive
                          ? 'border border-white/30 bg-white/25 text-white'
                          : 'bg-black/20 text-white/90'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Adaptive Layout: Full-Width when Scenario is active vs 2-Col for MCQs & Summary */}
        {isScenarioLayoutActive ? (
          <div>
            {/* Collapsible Horizontal Quiz Navigation Bar on Desktop */}
            <aside
              aria-label="Quiz navigation"
              className="mb-3 hidden rounded-[3px] border border-[#dee2e6] border-t-2 border-t-[#00629E] bg-white px-4 py-2.5 lg:block"
            >
              {renderNavigationContent(true)}
            </aside>

            <main className="rounded-[3px] border border-[#dee2e6] bg-white p-3.5 sm:p-5">
              {browseMode === 'single' && activeItem ? (
                <>
                  {renderQuestionItem(activeItem)}
                  <SingleQuestionPagination
                    safeIndex={safeIndex}
                    totalCount={totalCount}
                    isSubmitting={isSubmitting}
                    onGoToQuestion={goToQuestion}
                    onOpenSummary={openSummary}
                  />
                </>
              ) : (
                <div className="space-y-6">{visibleItems.map(renderQuestionItem)}</div>
              )}
            </main>

            {/* Bottom Secondary Bar in Single Mode */}
            {browseMode === 'single' && (
              <SingleModeSecondaryBar
                answeredCount={answeredCount}
                totalCount={totalCount}
                partialCount={partialCount}
                flaggedItems={flaggedItems}
                flaggedSet={flaggedSet}
                hasSections={hasSections}
                sectionGroups={sectionGroups}
                indexedQuestions={indexedQuestions}
                onGoToQuestion={goToQuestion}
                onOpenSummary={openSummary}
              />
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
            {/* Left Main Column */}
            <div className="min-w-0">
              <main className="rounded-[3px] border border-[#dee2e6] bg-white p-4 sm:p-5">
                {viewMode === 'question' ? (
                  browseMode === 'single' && activeItem ? (
                    <>
                      {renderQuestionItem(activeItem)}
                      <SingleQuestionPagination
                        safeIndex={safeIndex}
                        totalCount={totalCount}
                        isSubmitting={isSubmitting}
                        onGoToQuestion={goToQuestion}
                        onOpenSummary={openSummary}
                      />
                    </>
                  ) : (
                    <div className="space-y-6">{visibleItems.map(renderQuestionItem)}</div>
                  )
                ) : (
                  /* Summary of Attempt Screen (summary.php) */
                  <section aria-label="Summary of attempt">
                    <h2 className="mb-4 text-xl font-normal text-[#212529]">
                      Summary of attempt
                    </h2>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b-2 border-[#dee2e6] text-[13px] font-bold text-[#212529]">
                            <th scope="col" className="w-28 px-3 py-2.5">
                              Question
                            </th>
                            <th scope="col" className="px-3 py-2.5">
                              Status
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {sectionGroups.map((group, groupIdx) => (
                            <SummarySectionRows
                              key={`${group.sectionName ?? 'all'}-${groupIdx}`}
                              sectionName={group.sectionName}
                              items={group.items}
                              answers={answers}
                              flaggedSet={flaggedSet}
                              onJump={goToQuestion}
                            />
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-6 flex flex-col items-center gap-3.5">
                      <p className="text-center text-[13px] text-[#212529]">
                        This attempt must be submitted by {formattedDeadline}.
                      </p>

                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => goToQuestion(safeIndex)}
                          className="icab-glass-light rounded-full px-4 py-2 text-sm font-medium text-[#212529] transition-all duration-150 hover:-translate-y-px active:translate-y-0 disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
                        >
                          Return to attempt
                        </button>

                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => setSubmitModalOpen(true)}
                          className="icab-btn-dynamic icab-glass-blue inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-sm font-medium text-white disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
                        >
                          {isSubmitting ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              <span>Submitting...</span>
                            </>
                          ) : (
                            'Submit all and finish'
                          )}
                        </button>
                      </div>
                    </div>
                  </section>
                )}
              </main>

              {/* Bottom Secondary Bar in Single Mode */}
              {viewMode === 'question' && browseMode === 'single' && (
                <SingleModeSecondaryBar
                  answeredCount={answeredCount}
                  totalCount={totalCount}
                  partialCount={partialCount}
                  flaggedItems={flaggedItems}
                  flaggedSet={flaggedSet}
                  hasSections={hasSections}
                  sectionGroups={sectionGroups}
                  indexedQuestions={indexedQuestions}
                  onGoToQuestion={goToQuestion}
                  onOpenSummary={openSummary}
                />
              )}
            </div>

            {/* Right Sticky Quiz Navigation Sidebar */}
            <aside
              aria-label="Quiz navigation"
              className="hidden rounded-[3px] border border-[#dee2e6] border-t-2 border-t-[#00629E] bg-white p-3.5 lg:sticky lg:top-[64px] lg:block lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto"
            >
              {renderNavigationContent(false)}
            </aside>
          </div>
        )}
      </div>

      <AppFooter
        maxWidthClass={containerMaxWidth}
        onOpenGuide={() => setLeaveForGuideModalOpen(true)}
      />

      {/* Floating Calculator Popover */}
      <CalculatorPopover
        open={calculatorOpen}
        onClose={() => setCalculatorOpen(false)}
      />

      {/* Mobile / iPad Bottom Bar */}
      <div className="icab-glass-bar fixed inset-x-0 bottom-0 z-30 px-4 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto text-xs text-[#495057] tabular-nums">
            <div className="shrink-0 whitespace-nowrap">
              <span className="font-semibold text-[#212529]">
                {viewMode === 'summary'
                  ? 'Summary'
                  : browseMode === 'all'
                    ? `${visibleItems.length} shown`
                    : `Page ${safeIndex + 1}/${totalCount}`}
              </span>
              {' · '}
              <span>{answeredCount} saved</span>
            </div>
            {flaggedItems.length > 0 && (
              <div
                aria-label="Flagged questions"
                className="flex shrink-0 items-center gap-1 border-l border-slate-300/80 pl-2"
              >
                <Flag
                  className="h-3 w-3 shrink-0 fill-[#c9302c] text-[#c9302c]"
                  aria-hidden="true"
                />
                {flaggedItems.map((item) => (
                  <button
                    key={item.question.id}
                    type="button"
                    onClick={() => goToQuestion(item.index)}
                    aria-label={`Jump to flagged Question ${item.displayIndex}`}
                    className="inline-flex shrink-0 items-center rounded-full border border-[#c9302c]/40 bg-[#fff0f0]/95 px-2 py-0.5 text-[11px] font-semibold text-[#9E0B0F] hover:border-[#c9302c] hover:bg-[#ffe2e2]"
                  >
                    Q{item.displayIndex}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            ref={bottomNavTriggerRef}
            type="button"
            aria-expanded={mobilePaletteOpen}
            onClick={() => openMobilePalette(bottomNavTriggerRef.current)}
            className="icab-glass-light inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#212529]"
          >
            <Menu className="h-3.5 w-3.5 text-[#0f6cbf]" aria-hidden="true" />
            Quiz navigation
          </button>
        </div>
      </div>

      {/* Mobile / iPad Quiz Navigation Drawer */}
      {mobilePaletteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quiz navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeMobilePalette();
            }
          }}
          className="fixed inset-0 z-40 flex flex-col justify-end bg-black/45 backdrop-blur-xs lg:hidden"
        >
          <div
            ref={mobileDrawerRef}
            tabIndex={-1}
            className="icab-glass-sheet max-h-[78vh] overflow-y-auto rounded-t-2xl border-t border-white/75 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl focus:outline-none"
          >
            <div className="mb-2 flex items-center justify-end">
              <button
                ref={mobileDrawerCloseRef}
                type="button"
                onClick={closeMobilePalette}
                aria-label="Close Quiz navigation"
                className="rounded-[3px] p-1 text-[#495057] hover:bg-[#f8f9fa] hover:text-[#212529] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {renderNavigationContent(false)}
          </div>
        </div>
      )}

      {/* Moodle Submission Confirmation Modal */}
      <ModalDialog
        open={submitModalOpen}
        onClose={() => {
          if (!isSubmitting) setSubmitModalOpen(false);
        }}
        title="Confirmation"
        description="Once you submit, you will no longer be able to change your answers for this attempt."
        footer={
          <>
            <button
              type="button"
              autoFocus
              disabled={isSubmitting}
              onClick={() => setSubmitModalOpen(false)}
              className="rounded-[3px] bg-[#ced4da] px-3.5 py-2 text-sm font-normal text-[#212529] hover:bg-[#bbc3ca] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setSubmitModalOpen(false);
                onSubmit();
              }}
              className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#00629E] px-4 py-2 text-sm font-medium text-white hover:bg-[#004F81] disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Submitting...</span>
                </>
              ) : (
                'Submit all and finish'
              )}
            </button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-[#212529]">
          <dl className="grid grid-cols-2 gap-2 rounded-[2px] border border-[#dee2e6] bg-[#f8f9fa] p-3 text-center tabular-nums sm:grid-cols-4">
            <div>
              <dt className="text-xs text-[#495057]">Answer saved</dt>
              <dd className="mt-0.5 text-base font-bold text-[#212529]">{answeredCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#495057]">Incomplete</dt>
              <dd className="mt-0.5 text-base font-bold text-[#c9302c]">{partialCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#495057]">Not yet answered</dt>
              <dd className="mt-0.5 text-base font-bold text-[#495057]">{unansweredCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#495057]">Flagged</dt>
              <dd className="mt-0.5 text-base font-bold text-[#c9302c]">{flaggedCount}</dd>
            </div>
          </dl>

          {(partialCount > 0 || unansweredCount > 0 || flaggedCount > 0) && (
            <div className="flex items-start gap-2 rounded-[2px] border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                You still have{' '}
                {[
                  partialCount > 0
                    ? `${partialCount} Incomplete ${partialCount === 1 ? 'Question' : 'Questions'}`
                    : null,
                  unansweredCount > 0
                    ? `${unansweredCount} Unanswered ${unansweredCount === 1 ? 'Question' : 'Questions'}`
                    : null,
                  flaggedCount > 0
                    ? `${flaggedCount} Flagged ${flaggedCount === 1 ? 'Question' : 'Questions'}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
                .
              </span>
            </div>
          )}
        </div>
      </ModalDialog>

      {/* Discard Attempt Confirmation Modal */}
      <ModalDialog
        open={discardModalOpen}
        onClose={() => setDiscardModalOpen(false)}
        title="Discard this Attempt?"
        description="Your current Answers and timer will be cleared without saving a History Entry."
        footer={
          <>
            <button
              type="button"
              autoFocus
              onClick={() => setDiscardModalOpen(false)}
              className="rounded-[3px] bg-[#ced4da] px-3.5 py-2 text-sm font-normal text-[#212529] hover:bg-[#bbc3ca]"
            >
              Keep Working
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setDiscardModalOpen(false);
                onDiscard();
              }}
              className="rounded-[3px] bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              Discard Attempt
            </button>
          </>
        }
      >
        <p className="text-sm text-[#212529]">
          Use this if you started by mistake or want to pick another Exam. Discarded Attempts do not appear in Recent History.
        </p>
      </ModalDialog>

      {/* Leave Active Exam for Exam Guides Confirmation Modal */}
      <ModalDialog
        open={leaveForGuideModalOpen}
        onClose={() => setLeaveForGuideModalOpen(false)}
        title="Leave active exam for Exam Guides?"
        description="You currently have an exam attempt in progress."
        footer={
          <>
            <button
              type="button"
              autoFocus
              onClick={() => setLeaveForGuideModalOpen(false)}
              className="rounded-[3px] bg-[#ced4da] px-3.5 py-2 text-sm font-normal text-[#212529] hover:bg-[#bbc3ca]"
            >
              Stay in Exam
            </button>
            <button
              type="button"
              onClick={() => {
                setLeaveForGuideModalOpen(false);
                if (onOpenGuide) {
                  onOpenGuide();
                } else if (typeof window !== 'undefined') {
                  window.location.assign('/guide/');
                }
              }}
              className="rounded-[3px] bg-[#00629E] px-4 py-2 text-sm font-medium text-white hover:bg-[#004F81]"
            >
              Open Exam Guides
            </button>
          </>
        }
      >
        <p className="text-sm text-[#212529]">
          Your exam timer keeps running against your deadline until you submit or discard this attempt. Are you sure you want to leave the exam screen to open Exam Guides &amp; FAQ?
        </p>
      </ModalDialog>
    </div>
  );
}

interface SummarySectionRowsProps {
  sectionName: string | null;
  items: IndexedQuestionItem[];
  answers: Record<number, AnswerValue>;
  flaggedSet: Set<number>;
  onJump: (index: number) => void;
}

function SummarySectionRows({
  sectionName,
  items,
  answers,
  flaggedSet,
  onJump,
}: SummarySectionRowsProps) {
  return (
    <>
      {sectionName && (
        <tr className="border-b border-[#dee2e6] bg-[#e9ecef]/60">
          <td colSpan={2} className="px-3 py-2 text-xs font-bold text-[#212529]">
            {sectionName}
          </td>
        </tr>
      )}
      {items.map(({ question, index, displayIndex }, rowIdx) => {
        const status = getQuestionStatus(question, answers[question.id]);
        const statusLabel = getMoodleQuestionStatusLabel(status);
        const isFlagged = flaggedSet.has(question.id);

        return (
          <tr
            key={question.id}
            className={`border-b border-[#dee2e6] ${
              rowIdx % 2 === 1 ? 'bg-[#f8f9fa]' : 'bg-white'
            }`}
          >
            <td className="px-3 py-2.5 tabular-nums">
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onJump(index)}
                  className="text-sm font-medium text-[#0f6cbf] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
                >
                  {displayIndex}
                </button>
                {isFlagged && (
                  <Flag
                    aria-label="Flagged"
                    className="h-3.5 w-3.5 fill-[#c9302c] text-[#c9302c]"
                  />
                )}
              </div>
            </td>
            <td className="px-3 py-2.5 text-sm text-[#212529]">{statusLabel}</td>
          </tr>
        );
      })}
    </>
  );
}
