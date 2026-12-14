import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  ChevronDown,
  ChevronUp,
  Clock,
  LayoutGrid,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { CalculatorPopover } from '../components/CalculatorPopover';
import { ModalDialog } from '../components/ModalDialog';
import {
  QuestionCard,
  isQuestionAnswered,
  isQuestionPartiallyAnswered,
} from '../components/QuestionCard';
import { ScenarioWorkspace } from '../components/ScenarioWorkspace';
import {
  formatMMSS,
  getRemainingSeconds,
  isExpired,
  isWarningWindow,
} from '../domain/timer';
import type { AnswerValue, AttemptExam, AttemptQuestion } from '../domain/types';
import { formatScore } from '../utils/format';

export interface ExamViewProps {
  /** Strictly answer-isolated Exam (stripAnswerSecrets) — never contains answer keys or explanations. */
  exam: AttemptExam;
  durationMinutes: number;
  endsAt: number;
  answers: Record<number, AnswerValue>;
  flaggedIds: number[];
  isRetryAttempt?: boolean;
  onUpdateAnswer: (questionId: number, answer: AnswerValue) => void;
  onClearAnswer: (questionId: number) => void;
  onToggleFlag: (questionId: number) => void;
  onSubmit: () => void;
  onExpire: () => void;
  onDiscard: () => void;
}

type NavTabMode = 'section' | 'subject';

function getQuestionSectionName(question: AttemptQuestion): string {
  const trimmed = question.section?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : 'Other';
}

export function ExamView({
  exam,
  durationMinutes,
  endsAt,
  answers,
  flaggedIds,
  isRetryAttempt,
  onUpdateAnswer,
  onClearAnswer,
  onToggleFlag,
  onSubmit,
  onExpire,
  onDiscard,
}: ExamViewProps) {
  const [selectedTab, setSelectedTab] = useState<string>('All');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    getRemainingSeconds(endsAt, Date.now()),
  );
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [desktopPaletteCollapsed, setDesktopPaletteCollapsed] = useState(false);
  const [pendingScrollId, setPendingScrollId] = useState<number | null>(null);

  const hasExpiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  // Wall-clock countdown driven by endsAt (ADR-0002)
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

  // Smooth scroll after cross-tab palette jump
  useEffect(() => {
    if (pendingScrollId === null) return;
    const target = document.getElementById(`question-${pendingScrollId}`);
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setPendingScrollId(null);
  }, [pendingScrollId, selectedTab]);

  // Dismiss mobile palette drawer on Escape
  useEffect(() => {
    if (!mobilePaletteOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobilePaletteOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobilePaletteOpen]);

  const flaggedSet = useMemo(() => new Set(flaggedIds), [flaggedIds]);

  const { navMode, navTabs } = useMemo<{
    navMode: NavTabMode;
    navTabs: Array<{ id: string; label: string; count: number }>;
  }>(() => {
    const distinctNonEmptySections = new Set<string>();
    for (const q of exam.questions) {
      const sec = q.section?.trim();
      if (sec) distinctNonEmptySections.add(sec);
    }

    if (distinctNonEmptySections.size >= 2) {
      const sectionCounts = new Map<string, number>();
      for (const q of exam.questions) {
        const key = getQuestionSectionName(q);
        sectionCounts.set(key, (sectionCounts.get(key) ?? 0) + 1);
      }
      return {
        navMode: 'section',
        navTabs: [
          { id: 'All', label: 'All', count: exam.questions.length },
          ...Array.from(sectionCounts.entries()).map(([name, count]) => ({
            id: name,
            label: name,
            count,
          })),
        ],
      };
    }

    const subjectCounts = new Map<string, number>();
    for (const q of exam.questions) {
      subjectCounts.set(q.subject, (subjectCounts.get(q.subject) ?? 0) + 1);
    }
    return {
      navMode: 'subject',
      navTabs: [
        { id: 'All', label: 'All', count: exam.questions.length },
        ...Array.from(subjectCounts.entries()).map(([name, count]) => ({
          id: name,
          label: name,
          count,
        })),
      ],
    };
  }, [exam.questions]);

  const effectiveTab = navTabs.some((t) => t.id === selectedTab) ? selectedTab : 'All';

  const indexedQuestions = useMemo(
    () =>
      exam.questions.map((question, idx) => ({
        question,
        displayIndex: idx + 1,
      })),
    [exam.questions],
  );

  const visibleItems = useMemo(() => {
    if (effectiveTab === 'All') return indexedQuestions;
    if (navMode === 'section') {
      return indexedQuestions.filter(
        (item) => getQuestionSectionName(item.question) === effectiveTab,
      );
    }
    return indexedQuestions.filter((item) => item.question.subject === effectiveTab);
  }, [indexedQuestions, effectiveTab, navMode]);

  const hasVisibleScenario = useMemo(
    () => visibleItems.some((item) => item.question.kind === 'scenario'),
    [visibleItems],
  );

  const totalCount = exam.questions.length;
  const totalMarks = useMemo(
    () => exam.questions.reduce((sum, q) => sum + q.marks, 0),
    [exam.questions],
  );

  const { answeredCount, partialCount, unansweredCount } = useMemo(() => {
    let answered = 0;
    let partial = 0;
    for (const question of exam.questions) {
      const ans = answers[question.id];
      if (isQuestionAnswered(question, ans)) {
        answered += 1;
      } else if (isQuestionPartiallyAnswered(question, ans)) {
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
  const inWarning = isWarningWindow(remainingSeconds, durationMinutes);
  const isCritical = remainingSeconds <= 60;

  function handleJumpToQuestion(question: AttemptQuestion) {
    setMobilePaletteOpen(false);
    const matchesCurrentTab =
      effectiveTab === 'All' ||
      (navMode === 'section'
        ? getQuestionSectionName(question) === effectiveTab
        : question.subject === effectiveTab);
    if (!matchesCurrentTab) {
      setSelectedTab('All');
    }
    setPendingScrollId(question.id);
  }

  function renderPaletteLegend() {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-600 tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-white" />
          Unanswered ({unansweredCount})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-sky-600" />
          Partial ({partialCount})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
          Answered ({answeredCount})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs border-2 border-amber-500 bg-amber-100" />
          Flagged ({flaggedCount})
        </span>
      </div>
    );
  }

  function renderPaletteButtons(compactStrip = false) {
    return (
      <div className={compactStrip ? 'flex flex-wrap gap-1.5' : 'grid grid-cols-5 gap-2'}>
        {indexedQuestions.map(({ question, displayIndex }) => {
          const ans = answers[question.id];
          const isComplete = isQuestionAnswered(question, ans);
          const isPartial = !isComplete && isQuestionPartiallyAnswered(question, ans);
          const isFlagged = flaggedSet.has(question.id);

          let statusText = 'Unanswered';
          let buttonStyle =
            'border-slate-300 bg-white text-slate-700 hover:border-indigo-400 hover:text-indigo-700';

          if (isComplete && isFlagged) {
            statusText = 'Answered and Flagged';
            buttonStyle =
              'border-amber-500 bg-emerald-600 text-white ring-2 ring-amber-400/70 hover:bg-emerald-700';
          } else if (isComplete) {
            statusText = 'Answered';
            buttonStyle =
              'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700';
          } else if (isPartial && isFlagged) {
            statusText = 'Partially answered and Flagged';
            buttonStyle =
              'border-amber-500 bg-sky-600 text-white ring-2 ring-amber-400/70 hover:bg-sky-700';
          } else if (isPartial) {
            statusText = 'Partially answered';
            buttonStyle = 'border-sky-600 bg-sky-600 text-white hover:bg-sky-700';
          } else if (isFlagged) {
            statusText = 'Flagged';
            buttonStyle =
              'border-amber-500 bg-amber-50 text-amber-900 hover:bg-amber-100';
          }

          return (
            <button
              key={question.id}
              type="button"
              onClick={() => handleJumpToQuestion(question)}
              aria-label={`Question ${displayIndex} (${question.subject}) — ${statusText}`}
              className={`relative flex items-center justify-center rounded-lg border text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                compactStrip ? 'h-8 min-w-9 px-2' : 'h-9'
              } ${buttonStyle}`}
            >
              {displayIndex}
              {isFlagged && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-500"
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  const containerMaxWidth = hasVisibleScenario ? 'max-w-7xl' : 'max-w-6xl';

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-24 text-[#0f172a] lg:pb-12">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className={`mx-auto ${containerMaxWidth} px-4 py-3 sm:px-6`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Title + meta */}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                  {exam.examTitle}
                </h1>
                {isRetryAttempt && (
                  <span className="hidden shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 sm:inline-flex">
                    Retry
                  </span>
                )}
                {exam.keyStatus === 'unofficial-ai' && (
                  <span className="hidden shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 sm:inline-flex">
                    Unofficial AI Key
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600 tabular-nums">
                <span>
                  Answered:{' '}
                  <strong className="font-semibold text-slate-900">{answeredCount}</strong> /{' '}
                  {totalCount}
                </span>
                {partialCount > 0 && (
                  <span>
                    Partial:{' '}
                    <strong className="font-semibold text-sky-700">{partialCount}</strong>
                  </span>
                )}
                <span>
                  Total Marks:{' '}
                  <strong className="font-semibold text-slate-900">
                    {formatScore(totalMarks)}
                  </strong>
                </span>
              </div>
            </div>

            {/* Timer + Controls */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {/* Countdown Timer */}
              <div
                role="timer"
                aria-label="Time remaining"
                aria-live="off"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-bold tabular-nums ${
                  isCritical
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : inWarning
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-slate-50 text-slate-900'
                }`}
              >
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formatMMSS(remainingSeconds)}</span>
              </div>

              {/* Calculator Toggle */}
              <button
                type="button"
                aria-expanded={calculatorOpen}
                onClick={() => setCalculatorOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  calculatorOpen
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Calculator</span>
              </button>

              {/* Discard Attempt */}
              <button
                type="button"
                onClick={() => setDiscardModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Discard</span>
              </button>

              {/* Submit Exam */}
              <button
                type="button"
                onClick={() => setSubmitModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:px-4 sm:py-2 sm:text-sm"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Submit Exam
              </button>
            </div>
          </div>

          {/* Section or Subject Navigation Tabs */}
          {navTabs.length > 2 && (
            <div
              role="tablist"
              aria-label={
                navMode === 'section'
                  ? 'Filter Questions by Section'
                  : 'Filter Questions by Subject'
              }
              className="mt-3 flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 pt-2.5"
            >
              {navTabs.map((tab) => {
                const isActive = effectiveTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedTab(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                      isActive
                        ? 'bg-indigo-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.25 text-[11px] font-semibold tabular-nums ${
                        isActive
                          ? 'bg-indigo-600 text-indigo-100'
                          : 'bg-white text-slate-600'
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
      </header>

      {/* Main Content Layout: Full-width when ScenarioWorkspace is active, 2-col otherwise */}
      {hasVisibleScenario ? (
        <div className="mx-auto max-w-7xl space-y-5 px-4 pt-6 sm:px-6">
          {/* Desktop Full-Width Collapsible Question Palette Bar */}
          <aside
            aria-label="Question Navigation Palette"
            className="hidden rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs lg:block"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <LayoutGrid className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  Question Palette
                </h2>
                {renderPaletteLegend()}
              </div>
              <button
                type="button"
                aria-expanded={!desktopPaletteCollapsed}
                onClick={() => setDesktopPaletteCollapsed((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {desktopPaletteCollapsed ? (
                  <>
                    <span>Show Palette</span>
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <span>Hide Palette</span>
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>

            {!desktopPaletteCollapsed && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                {renderPaletteButtons(true)}
              </div>
            )}
          </aside>

          <main className="space-y-5">
            {visibleItems.map(({ question, displayIndex }) =>
              question.kind === 'scenario' ? (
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
              ) : (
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
              ),
            )}
          </main>
        </div>
      ) : (
        <div className="mx-auto grid max-w-6xl gap-6 px-4 pt-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          {/* Scrollable Question List */}
          <main className="space-y-5">
            {visibleItems.map(({ question, displayIndex }) =>
              question.kind === 'scenario' ? (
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
              ) : (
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
              ),
            )}
          </main>

          {/* Desktop Sticky Question Palette */}
          <aside
            aria-label="Question Navigation Palette"
            className="hidden rounded-xl border border-slate-200 bg-white p-4 shadow-2xs lg:sticky lg:top-28 lg:flex lg:max-h-[calc(100vh-8rem)] lg:flex-col"
          >
            <div className="mb-3 flex shrink-0 items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <LayoutGrid className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                Question Palette
              </h2>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {answeredCount}/{totalCount}
              </span>
            </div>
            <div className="mb-3">{renderPaletteLegend()}</div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              {renderPaletteButtons(false)}
            </div>
          </aside>
        </div>
      )}

      {/* Floating Calculator Popover */}
      <CalculatorPopover
        open={calculatorOpen}
        onClose={() => setCalculatorOpen(false)}
      />

      {/* Mobile Palette Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur-xs lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="text-xs text-slate-700 tabular-nums">
            <span className="font-semibold text-emerald-700">{answeredCount}</span> answered
            {partialCount > 0 && (
              <>
                {' · '}
                <span className="font-semibold text-sky-700">{partialCount}</span> partial
              </>
            )}
            {' · '}
            <span className="font-semibold text-amber-700">{flaggedCount}</span> flagged
          </div>
          <button
            type="button"
            onClick={() => setMobilePaletteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
            Question Palette
          </button>
        </div>
      </div>

      {/* Mobile Palette Drawer */}
      {mobilePaletteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Question Navigation Palette"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setMobilePaletteOpen(false);
            }
          }}
          className="fixed inset-0 z-40 flex flex-col justify-end bg-slate-900/45 backdrop-blur-[1px] lg:hidden"
        >
          <div className="max-h-[75vh] overflow-y-auto rounded-t-2xl border-t border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Question Palette</h2>
              <button
                type="button"
                onClick={() => setMobilePaletteOpen(false)}
                aria-label="Close Question Palette"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mb-3">{renderPaletteLegend()}</div>
            {renderPaletteButtons(false)}
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      <ModalDialog
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        title="Submit Exam now?"
        description="Once submitted, your Answers are locked and your Score, Breakdown, and Explanations will be shown."
        footer={
          <>
            <button
              type="button"
              autoFocus
              onClick={() => setSubmitModalOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Continue Exam
            </button>
            <button
              type="button"
              onClick={() => {
                setSubmitModalOpen(false);
                onSubmit();
              }}
              className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
            >
              Confirm Submit
            </button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-700">
          <dl className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-center tabular-nums sm:grid-cols-4">
            <div>
              <dt className="text-xs text-slate-500">Answered</dt>
              <dd className="mt-0.5 text-base font-bold text-emerald-700">{answeredCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Partial</dt>
              <dd className="mt-0.5 text-base font-bold text-sky-700">{partialCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Unanswered</dt>
              <dd className="mt-0.5 text-base font-bold text-slate-900">{unansweredCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Flagged</dt>
              <dd className="mt-0.5 text-base font-bold text-amber-700">{flaggedCount}</dd>
            </div>
          </dl>

          {(partialCount > 0 || unansweredCount > 0 || flaggedCount > 0) && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                You still have{' '}
                {[
                  partialCount > 0
                    ? `${partialCount} Partially Answered ${partialCount === 1 ? 'Question' : 'Questions'}`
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
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Keep Working
            </button>
            <button
              type="button"
              onClick={() => {
                setDiscardModalOpen(false);
                onDiscard();
              }}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Discard Attempt
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          Use this if you started by mistake or want to pick another Exam. Discarded Attempts do not appear in Recent History.
        </p>
      </ModalDialog>
    </div>
  );
}
