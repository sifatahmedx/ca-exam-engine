import { Suspense, lazy, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Clock,
  Eye,
  FileText,
  History,
  Info,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { isCloudApiEnabled } from '../config/api';
import {
  IT_EXAM_NOTE,
  inferCourseSlugFromSubject,
  isInformationTechnologyExam,
} from '../config/leaderboard';
import { getCAExams } from '../data/caExams';
import type { GuideSubjectSlug } from '../data/guideData';
import {
  clampExamDurationMinutes,
  formatHMMSS,
  formatMMSS,
} from '../domain/timer';
import type {
  AttemptExam,
  Exam,
  ExamKeyStatus,
  ExamOverrides,
  HistoryEntry,
  SavedCustomExam,
  ValidationIssue,
} from '../domain/types';
import {
  getSavedCustomExamSummary,
  type OfficialExamOverride,
} from '../storage/customExamsDb';
import { AppFooter } from '../components/AppFooter';
import { IcabBrandMark } from '../components/IcabBrandMark';
import { ModalDialog } from '../components/ModalDialog';
import { SegmentedToggle } from '../components/SegmentedToggle';
import type {
  StartExamMeta,
  StagedExamState,
} from '../components/StartExamModal';
import {
  formatAccuracy,
  formatPercentage,
  formatScore,
  formatTimestamp,
} from '../utils/format';
import { getSubjectBadgeClass } from '../utils/subjects';
import {
  compareExamTitles,
  compareExamsBySubjectAndSequence,
} from '../utils/examOrder';

const LazyGuideView = lazy(() =>
  import('./GuideView').then((m) => ({ default: m.GuideView })),
);
const LazyLeaderboardView = lazy(() =>
  import('./LeaderboardView').then((m) => ({ default: m.LeaderboardView })),
);
const LazyAddExamModal = lazy(() =>
  import('../components/AddExamModal').then((m) => ({
    default: m.AddExamModal,
  })),
);
const LazyStartExamModal = lazy(() =>
  import('../components/StartExamModal').then((m) => ({
    default: m.StartExamModal,
  })),
);

function formatElapsedDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  return safe >= 3600 ? formatHMMSS(safe) : formatMMSS(safe);
}

function LazyTabFallback({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="rounded-xl border border-[#d7dfe7] bg-white px-6 py-12 text-center text-sm text-slate-600 shadow-2xs"
    >
      Loading {label}…
    </div>
  );
}

export type { StagedExamState };

export interface LeaderboardFocusTarget {
  courseSlug?: string | null;
  examId?: string;
}

export interface SetupViewProps {
  activeTab?: HomeTab;
  onChangeTab?: (tab: HomeTab) => void;
  guideSubject?: GuideSubjectSlug | null;
  onSelectGuideSubject?: (slug: GuideSubjectSlug) => void;
  onBackToGuideOverview?: () => void;
  onLaunchExamsFromGuide?: (subjectFilter?: string) => void;
  subjectFilter?: string;
  onChangeSubjectFilter?: (subject: string) => void;
  leaderboardFocus?: LeaderboardFocusTarget | null;
  onChangeLeaderboardFocus?: (focus: LeaderboardFocusTarget | null) => void;
  stagedExam: StagedExamState | null;
  onStageExam: (staged: StagedExamState | null) => void;
  onStartExam: (
    exam: Exam | AttemptExam,
    overrides: ExamOverrides,
    isRetryAttempt?: boolean,
    meta?: StartExamMeta,
  ) => void;
  customExams: SavedCustomExam[];
  officialExamOverrides?: Record<string, OfficialExamOverride>;
  customExamsLoading: boolean;
  customExamSaveWarning?: string | null;
  onImportCustomExam: (exam: Exam, addedBy: string) => Promise<void>;
  onSelectCustomExam?: (
    entry: SavedCustomExam,
  ) => Promise<ValidationIssue[] | void> | void;
  onDeleteCustomExam: (id: string) => Promise<void> | void;
  onSelectCAExam: (slug: string) => Promise<ValidationIssue[]>;
  historyEntries: HistoryEntry[];
  historyAvailable: boolean;
  historyLoading: boolean;
  historyError?: string;
  onReviewHistory: (entry: HistoryEntry) => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
}

export type HomeTab = 'exams' | 'history' | 'guide' | 'leaderboard';

interface ExamCardItem {
  key: string;
  kind: 'ca' | 'custom';
  title: string;
  subjects: string[];
  questionCount?: number;
  totalMarks?: number;
  durationMinutes?: number;
  exhibitCount?: number;
  keyStatus?: ExamKeyStatus;
  addedBy?: string;
  canDelete?: boolean;
  caSlug?: string;
  customEntry?: SavedCustomExam;
}


function countCustomExamExhibits(exam: Exam): number {
  const topIds = new Set((exam.exhibits ?? []).map((ex) => ex.id));
  let inlineCount = 0;
  for (const question of exam.questions) {
    if (question.kind === 'scenario' && question.exhibits) {
      for (const exhibit of question.exhibits) {
        if (!topIds.has(exhibit.id)) {
          inlineCount += 1;
        }
      }
    }
  }
  return topIds.size + inlineCount;
}

export function SetupView({
  activeTab: controlledTab,
  onChangeTab,
  guideSubject: controlledGuideSubject,
  onSelectGuideSubject,
  onBackToGuideOverview,
  onLaunchExamsFromGuide,
  subjectFilter: controlledSubjectFilter,
  onChangeSubjectFilter,
  leaderboardFocus,
  onChangeLeaderboardFocus,
  stagedExam,
  onStageExam,
  onStartExam,
  customExams,
  officialExamOverrides,
  customExamsLoading,
  customExamSaveWarning,
  onImportCustomExam,
  onSelectCustomExam,
  onDeleteCustomExam,
  onSelectCAExam,
  historyEntries,
  historyAvailable,
  historyLoading,
  historyError,
  onReviewHistory,
  onDeleteHistory,
  onClearHistory,
}: SetupViewProps) {
  const caExams = useMemo(() => getCAExams(), []);

  const [uncontrolledTab, setUncontrolledTab] = useState<HomeTab>('exams');
  const activeTab = controlledTab ?? uncontrolledTab;
  const setActiveTab = (next: HomeTab) => {
    setUncontrolledTab(next);
    onChangeTab?.(next);
  };
  const [uncontrolledGuideSubject, setUncontrolledGuideSubject] =
    useState<GuideSubjectSlug | null>(null);
  const activeGuideSubject =
    controlledGuideSubject !== undefined
      ? controlledGuideSubject
      : uncontrolledGuideSubject;
  const [uncontrolledSubjectFilter, setUncontrolledSubjectFilter] =
    useState<string>('All');
  const subjectFilter = controlledSubjectFilter ?? uncontrolledSubjectFilter;
  const setSubjectFilter = (next: string) => {
    setUncontrolledSubjectFilter(next);
    onChangeSubjectFilter?.(next);
  };
  const [loadingCardKey, setLoadingCardKey] = useState<string | null>(null);
  const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>([]);

  const [addExamModalOpen, setAddExamModalOpen] = useState(false);
  const [clearHistoryConfirmOpen, setClearHistoryConfirmOpen] = useState(false);
  const [pendingDeleteCustomExam, setPendingDeleteCustomExam] =
    useState<SavedCustomExam | null>(null);

  const cloudApiEnabled = isCloudApiEnabled();

  const allExamCards = useMemo<ExamCardItem[]>(() => {
    const customCards: ExamCardItem[] = customExams.map((entry) => {
      const summary = getSavedCustomExamSummary(entry);
      const subjectNames = Object.keys(summary.subjects).filter(Boolean);
      const subjects =
        subjectNames.length > 0
          ? subjectNames
          : summary.subject
            ? [summary.subject]
            : ['General'];
      return {
        key: `custom:${entry.id}`,
        kind: 'custom',
        title: summary.examTitle,
        subjects,
        questionCount: summary.questionCount,
        totalMarks: summary.totalMarks,
        durationMinutes: summary.durationMinutes,
        exhibitCount: entry.exam ? countCustomExamExhibits(entry.exam) : undefined,
        keyStatus: summary.keyStatus,
        addedBy: entry.addedBy,
        canDelete: entry.source !== 'cloud' && !cloudApiEnabled,
        customEntry: entry,
      };
    });

    const caCards: ExamCardItem[] = caExams.map((meta) => {
      const override = officialExamOverrides?.[meta.slug];
      return {
        key: `ca:${meta.slug}`,
        kind: 'ca',
        title: override?.title || meta.label,
        subjects: meta.subjects.length > 0 ? meta.subjects : [meta.subjectGroup],
        questionCount: meta.questionCount,
        totalMarks: override?.totalMarks ?? meta.totalMarks,
        durationMinutes:
          override?.durationMinutes !== undefined
            ? clampExamDurationMinutes(override.durationMinutes)
            : meta.durationMinutes,
        exhibitCount: meta.exhibitCount,
        keyStatus: meta.keyStatus,
        caSlug: meta.slug,
      };
    });

    return [...customCards, ...caCards].sort((a, b) => {
      const cmp = compareExamsBySubjectAndSequence(
        { subject: a.subjects[0], title: a.title },
        { subject: b.subjects[0], title: b.title },
      );
      if (cmp !== 0) return cmp;
      return a.key.localeCompare(b.key);
    });
  }, [customExams, caExams, officialExamOverrides, cloudApiEnabled]);

  const effectiveFilter = subjectFilter || 'All';

  const filterPills = useMemo(() => {
    const discoveredSubjects = new Set<string>();
    for (const card of allExamCards) {
      for (const subject of card.subjects) {
        discoveredSubjects.add(subject);
      }
    }
    if (effectiveFilter !== 'All') {
      discoveredSubjects.add(effectiveFilter);
    }

    const orderedSubjects = Array.from(discoveredSubjects).sort((a, b) =>
      a.localeCompare(b),
    );

    const pills: Array<{ id: string; label: string; count: number }> = [
      { id: 'All', label: 'All', count: allExamCards.length },
    ];

    for (const subject of orderedSubjects) {
      const count = allExamCards.filter((card) =>
        card.subjects.includes(subject),
      ).length;
      if (count > 0 || subject === effectiveFilter) {
        pills.push({ id: subject, label: subject, count });
      }
    }

    return pills;
  }, [allExamCards, effectiveFilter]);

  const visibleExamCards = useMemo(() => {
    if (effectiveFilter === 'All') return allExamCards;
    return allExamCards
      .filter((card) => card.subjects.includes(effectiveFilter))
      .sort((a, b) => {
        const cmp = compareExamTitles(a.title, b.title);
        if (cmp !== 0) return cmp;
        return a.key.localeCompare(b.key);
      });
  }, [allExamCards, effectiveFilter]);

  function stageExam(
    exam: Exam | AttemptExam,
    overrides?: Partial<ExamOverrides>,
    isRetry = false,
    meta?: {
      examSlug?: string;
      examId?: string;
      examKind?: 'official' | 'custom';
      courseSlug?: string | null;
      isOfficialExam?: boolean;
    },
  ) {
    setValidationIssues([]);
    const passPercentage = overrides?.passPercentage ?? exam.passPercentage;
    onStageExam({
      exam,
      ...(meta?.examSlug ? { examSlug: meta.examSlug } : {}),
      ...(meta?.examId ? { examId: meta.examId } : {}),
      ...(meta?.examKind ? { examKind: meta.examKind } : {}),
      ...(meta?.courseSlug !== undefined ? { courseSlug: meta.courseSlug } : {}),
      ...(meta?.isOfficialExam !== undefined
        ? { isOfficialExam: meta.isOfficialExam }
        : {}),
      overrides: {
        durationMinutes: clampExamDurationMinutes(
          overrides?.durationMinutes ?? exam.durationMinutes,
        ),
        ...(passPercentage !== undefined ? { passPercentage } : {}),
      },
      isRetryAttempt: isRetry,
    });
  }

  async function handleCardClick(card: ExamCardItem) {
    if (loadingCardKey !== null) return;

    if (card.kind === 'custom' && card.customEntry) {
      if (onSelectCustomExam) {
        setLoadingCardKey(card.key);
        setValidationIssues([]);
        try {
          const issues = await onSelectCustomExam(card.customEntry);
          if (Array.isArray(issues) && issues.length > 0) {
            setValidationIssues(issues);
          }
        } catch (error) {
          setValidationIssues([
            {
              path: 'exam',
              message:
                error instanceof Error
                  ? error.message
                  : 'Could not load this exam.',
            },
          ]);
        } finally {
          setLoadingCardKey(null);
        }
      } else if (card.customEntry.exam) {
        stageExam(card.customEntry.exam, undefined, false, {
          examId: card.customEntry.id,
          examKind: 'custom',
          courseSlug:
            card.customEntry.courseSlug ??
            inferCourseSlugFromSubject(card.subjects[0]),
          isOfficialExam: Boolean(card.customEntry.isOfficial),
        });
      }
      return;
    }

    if (card.kind === 'ca' && card.caSlug) {
      setLoadingCardKey(card.key);
      setValidationIssues([]);
      try {
        const issues = await onSelectCAExam(card.caSlug);
        if (issues.length > 0) {
          setValidationIssues(issues);
        }
      } catch (error) {
        setValidationIssues([
          {
            path: 'exam',
            message:
              error instanceof Error
                ? error.message
                : 'Could not load this exam.',
          },
        ]);
      } finally {
        setLoadingCardKey(null);
      }
    }
  }

  async function handleModalImportExam(exam: Exam, addedBy: string) {
    await onImportCustomExam(exam, addedBy);
    setAddExamModalOpen(false);
    setActiveTab('exams');
  }

  return (
    <div
      className={`flex min-h-screen flex-col text-[#212529] ${
        activeTab === 'leaderboard' ? 'icab-leaderboard-canvas' : 'icab-page-canvas'
      }`}
    >
      {/* Top ICAB Red Utility Ribbon */}
      <div className="icab-red-banner icab-vt-ribbon hidden border-b border-black/15 text-white sm:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-1.5 text-[11px] font-medium tracking-wide sm:px-6">
          <span className="text-white/95">
            CA Certificate Level · Computer-Based Practice
          </span>
          <span className="text-white/90 tabular-nums">
            {allExamCards.length} {allExamCards.length === 1 ? 'Paper' : 'Papers'} ·{' '}
            {historyEntries.length}{' '}
            {historyEntries.length === 1 ? 'Attempt' : 'Attempts'} Completed
          </span>
        </div>
      </div>

      {/* Sticky Main Heading Bar (ICAB Blue) */}
      <header className="icab-glass-sticky-blue icab-vt-header sticky top-0 z-20 border-b-2 border-[#00416B] text-white shadow-sm">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-3 px-4 py-3 sm:px-6 sm:max-[919px]:grid-cols-2 min-[920px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[920px]:gap-2 lg:gap-3">
          <button
            type="button"
            aria-label="CA Exam Engine home"
            onClick={() => {
              setActiveTab('exams');
              const reducedMotion = Boolean(
                typeof window !== 'undefined' &&
                  typeof window.matchMedia === 'function' &&
                  window.matchMedia('(prefers-reduced-motion: reduce)').matches,
              );
              window.scrollTo({
                top: 0,
                behavior: reducedMotion ? 'auto' : 'smooth',
              });
            }}
            className="group flex min-w-0 cursor-pointer items-center justify-center gap-2 rounded-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:justify-start min-[920px]:justify-self-start lg:gap-3.5"
          >
            <IcabBrandMark size="md" />
            <span aria-hidden="true" className="h-5 w-px shrink-0 bg-white/25 lg:h-6" />
            <h1 className="whitespace-nowrap text-base font-bold leading-none tracking-tight text-white lg:text-xl">
              <span className="sr-only">CA </span>Exam Engine
            </h1>
          </button>

          <nav
            aria-label="Main sections"
            className="order-2 flex min-w-0 max-w-full justify-center sm:max-[919px]:order-3 sm:max-[919px]:col-span-2 min-[920px]:order-2 min-[920px]:col-span-1 min-[920px]:justify-self-center"
          >
            <SegmentedToggle<'exams' | 'history' | 'guide'>
              ariaLabel="Workspace sections"
              value={
                activeTab === 'history'
                  ? 'history'
                  : activeTab === 'guide'
                    ? 'guide'
                    : 'exams'
              }
              onChange={(next) => {
                if (next === 'guide' && activeTab === 'guide') {
                  setUncontrolledGuideSubject(null);
                  if (onBackToGuideOverview) {
                    onBackToGuideOverview();
                    return;
                  }
                }
                setActiveTab(next);
              }}
              options={[
                {
                  value: 'exams',
                  label: 'Exams',
                  icon: <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />,
                },
                {
                  value: 'history',
                  label: 'History',
                  icon: <History className="h-3.5 w-3.5" aria-hidden="true" />,
                  badge: historyEntries.length > 0 ? historyEntries.length : undefined,
                },
                {
                  value: 'guide',
                  label: 'Guide',
                  icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />,
                },
              ]}
            />
          </nav>

          <div className="order-3 flex min-w-0 flex-nowrap items-center justify-center gap-1.5 sm:max-[919px]:order-2 sm:max-[919px]:justify-end min-[920px]:order-3 min-[920px]:justify-self-end lg:gap-2">
            <button
              type="button"
              aria-pressed={activeTab === 'leaderboard'}
              onClick={() => {
                if (activeTab === 'leaderboard') {
                  onChangeLeaderboardFocus?.(null);
                  setActiveTab('exams');
                } else {
                  setActiveTab('leaderboard');
                }
              }}
              className={`icab-btn-dynamic inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs lg:px-4 lg:py-2 xl:px-5 xl:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                activeTab === 'leaderboard'
                  ? 'icab-glass-baby-pink font-semibold text-white drop-shadow-[0_1px_1px_rgba(131,24,67,0.35)]'
                  : 'icab-glass-header-cta font-semibold text-white'
              }`}
            >
              <Trophy
                className={`h-3.5 w-3.5 lg:h-4 lg:w-4 ${
                  activeTab === 'leaderboard' ? 'text-white' : 'text-amber-200'
                }`}
                aria-hidden="true"
              />
              Leaderboard
            </button>
            <button
              type="button"
              onClick={() => setAddExamModalOpen(true)}
              className="icab-btn-dynamic icab-glass-header-cta inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-white lg:px-4 lg:py-2 xl:min-w-[144px] xl:px-6 xl:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Plus className="h-3.5 w-3.5 lg:h-4 lg:w-4" aria-hidden="true" />
              Add Exam
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Validation Error Alert (e.g., if lazy-loading a CA Sample Paper fails) */}
        {validationIssues.length > 0 && (
          <section
            role="alert"
            aria-label="Exam validation errors"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-sm font-semibold text-rose-900">
                    Could not load Exam ({validationIssues.length}{' '}
                    {validationIssues.length === 1 ? 'issue' : 'issues'})
                  </h2>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-rose-800">
                    {validationIssues.map((issue, idx) => (
                      <li key={`${issue.path}-${idx}`}>
                        <span className="font-mono text-xs font-medium text-rose-900">
                          {issue.path}
                        </span>
                        {': '}
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setValidationIssues([])}
                aria-label="Dismiss validation errors"
                className="rounded-md p-1 text-rose-600 hover:bg-rose-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {activeTab === 'exams' ? (
          <section aria-label="Exams Library" className="space-y-5">
            <div className="overflow-hidden rounded-[6px] border border-[#d7dfe7] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
              <div className="icab-red-banner flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-white">
                <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  Exams
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <span className="rounded-[4px] border border-white/15 bg-black/20 px-2.5 py-1 font-medium text-white backdrop-blur-xs">
                    {allExamCards.length} {allExamCards.length === 1 ? 'Paper' : 'Papers'}
                  </span>
                  <span className="rounded-[4px] border border-white/15 bg-black/20 px-2.5 py-1 text-white/95 backdrop-blur-xs">
                    {historyEntries.length}{' '}
                    {historyEntries.length === 1 ? 'Attempt' : 'Attempts'} completed
                  </span>
                  {customExamsLoading && (
                    <span className="text-white/85">Syncing custom library…</span>
                  )}
                </div>
              </div>
              <div className="bg-white px-5 py-3">
                <p className="text-sm text-[#495057]">
                  Take a mock exam from the library below, or upload your own exam.
                </p>
              </div>
            </div>

            {/* Subject & Custom Filter Pills */}
            <div
              role="group"
              aria-label="Filter Exams by Subject"
              className="flex flex-wrap gap-2"
            >
              {filterPills.map((pill) => {
                const isSelected = effectiveFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSubjectFilter(pill.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-150 active:scale-[0.98] tabular-nums sm:text-sm ${
                      isSelected
                        ? 'icab-btn-dynamic icab-glass-red text-white'
                        : 'icab-glass-light text-[#212529]'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[11px] font-semibold ${
                        isSelected
                          ? 'bg-black/20 text-white'
                          : 'bg-[#eef2f6] text-[#495057]'
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Full-Width Exams Grid */}
            {visibleExamCards.length === 0 ? (
              <div className="rounded-[6px] border border-dashed border-[#ced4da] bg-white px-6 py-12 text-center">
                <p className="text-sm font-semibold text-[#212529]">
                  {effectiveFilter !== 'All'
                    ? `No ${effectiveFilter} papers are available right now.`
                    : 'No Exams match this filter yet.'}
                </p>
                <p className="mt-1.5 text-xs text-[#6c757d]">
                  {effectiveFilter !== 'All'
                    ? 'Switch back to all available subjects, or click Add Exam to import a custom paper.'
                    : 'Select All or click Add Exam in the menu bar to import a new Exam.'}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {effectiveFilter !== 'All' && (
                    <button
                      type="button"
                      onClick={() => setSubjectFilter('All')}
                      className="icab-btn-dynamic icab-glass-red inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
                    >
                      Show All Papers
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAddExamModalOpen(true)}
                    className="icab-glass-light inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#212529]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Exam
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleExamCards.map((card) => {
                  const isLoading = loadingCardKey === card.key;
                  const showItExamNote = isInformationTechnologyExam({
                    courseSlug: card.customEntry?.courseSlug,
                    examSlug: card.caSlug,
                    subjects: card.subjects,
                    examSubject: card.subjects[0],
                  });
                  return (
                    <div
                      key={card.key}
                      className="icab-exam-card icab-card-enter group relative flex flex-col justify-between rounded-[6px]"
                    >
                      {card.kind === 'custom' && card.customEntry && (
                        <div className="absolute right-3 top-3 z-10 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const targetCourse =
                                card.customEntry!.courseSlug ??
                                inferCourseSlugFromSubject(card.subjects[0]);
                              onChangeLeaderboardFocus?.({
                                courseSlug: targetCourse,
                                examId: card.customEntry!.id,
                              });
                              setActiveTab('leaderboard');
                            }}
                            aria-label={`View Leaderboard for ${card.title}`}
                            title="View Leaderboard"
                            className="inline-flex min-h-[32px] min-w-[36px] items-center justify-center gap-1 rounded-[4px] border border-[#b8d4e0] bg-white/90 px-2 py-1 text-[11px] font-semibold text-[#004F81] transition-colors hover:bg-[#e7f3f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
                          >
                            <Trophy className="h-3 w-3 text-[#be185d]" aria-hidden="true" />
                            <span className="hidden sm:inline">Ranks</span>
                          </button>
                          {card.canDelete && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteCustomExam(card.customEntry!)}
                              aria-label={`Delete Custom Exam ${card.title}`}
                              title="Delete Custom Exam"
                              className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-[4px] p-1.5 text-[#6c757d] transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={loadingCardKey !== null}
                        aria-busy={isLoading || undefined}
                        onClick={() => void handleCardClick(card)}
                        className={`flex h-full w-full flex-col justify-between rounded-[6px] p-5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E0B0F] ${
                          isLoading ? 'cursor-wait opacity-65' : ''
                        }`}
                      >
                        <div className="space-y-3">
                          <div
                            className={`flex flex-wrap items-center gap-1.5 ${
                              card.kind === 'custom'
                                ? card.canDelete
                                  ? 'pr-20 sm:pr-28'
                                  : 'pr-10 sm:pr-24'
                                : ''
                            }`}
                          >
                            {card.subjects.map((subject) => (
                              <span
                                key={subject}
                                className={`inline-flex items-center rounded-[4px] border px-2.5 py-0.5 text-xs font-semibold ${getSubjectBadgeClass(subject)}`}
                              >
                                {subject}
                              </span>
                            ))}
                            {(card.kind === 'ca' || card.customEntry?.isOfficial) && (
                              <span className="inline-flex items-center rounded-[4px] border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                                Official
                              </span>
                            )}
                            {card.kind === 'custom' && !card.customEntry?.isOfficial && (
                              <span className="inline-flex items-center rounded-[4px] border border-[#ced4da] bg-[#f8f9fa] px-2.5 py-0.5 text-xs font-medium text-[#495057]">
                                Custom
                              </span>
                            )}
                            {card.kind === 'custom' && card.addedBy && (
                              <span className="inline-flex items-center rounded-[4px] border border-[#b8d4e0] bg-[#e7f3f5]/75 px-2.5 py-0.5 text-xs font-medium text-[#004F81]">
                                Added by {card.addedBy}
                              </span>
                            )}
                          </div>

                          <h3 className="text-base font-semibold leading-snug text-[#212529] transition-colors duration-150 group-hover:text-[#73060A]">
                            {card.title}
                          </h3>
                          {showItExamNote && (
                            <p className="flex items-start gap-1.5 rounded-[4px] border border-sky-200/80 bg-sky-50/75 px-2.5 py-1.5 text-xs leading-snug text-sky-900">
                              <Info
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-700"
                                aria-hidden="true"
                              />
                              <span>{IT_EXAM_NOTE}</span>
                            </p>
                          )}
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#e5eaf0] pt-3 text-xs text-[#495057] tabular-nums">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            {card.questionCount !== undefined && (
                              <span>
                                <strong className="font-semibold text-[#212529]">
                                  {card.questionCount}
                                </strong>{' '}
                                {card.questionCount === 1 ? 'Question' : 'Questions'}
                              </span>
                            )}
                            {card.totalMarks !== undefined && (
                              <span>· {formatScore(card.totalMarks)} marks</span>
                            )}
                            {card.durationMinutes !== undefined && (
                              <span>· {card.durationMinutes} min</span>
                            )}
                            {card.exhibitCount !== undefined && card.exhibitCount > 0 && (
                              <span>
                                · {card.exhibitCount}{' '}
                                {card.exhibitCount === 1 ? 'Exhibit' : 'Exhibits'}
                              </span>
                            )}
                          </div>

                          <span className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border border-[#9E0B0F]/15 bg-[#9E0B0F]/[0.06] px-2 py-1 font-semibold text-[#9E0B0F] backdrop-blur-xs transition-all duration-150 group-hover:border-[#9E0B0F]/30 group-hover:bg-[#9E0B0F]/[0.12] group-hover:text-[#73060A]">
                            {isLoading ? 'Loading…' : 'Open'}
                            {!isLoading && (
                              <ArrowRight
                                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : activeTab === 'history' ? (
          /* Full-Width History Tab */
          <section
            aria-label="Recent History"
            className="overflow-hidden rounded-[6px] border border-[#d7dfe7] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]"
          >
            <div className="icab-red-banner flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-white sm:px-6">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <History className="h-5 w-5 text-white" aria-hidden="true" />
                  Recent History
                </h2>
                <p className="mt-0.5 text-sm text-white/85">
                  Your last 15 completed Attempts are saved locally for full review and retakes.
                </p>
              </div>
              {historyEntries.length > 0 && (
                <button
                  type="button"
                  onClick={() => setClearHistoryConfirmOpen(true)}
                  className="icab-btn-dynamic icab-glass-dark rounded-full px-3.5 py-1.5 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="p-5 sm:p-6">

            {!historyAvailable && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
              >
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <span>
                  Local History storage (IndexedDB) is unavailable in this browser context. You can still take Exams and review results immediately after submitting.
                  {historyError ? ` (${historyError})` : ''}
                </span>
              </div>
            )}

            {historyLoading ? (
              <p className="mt-6 text-sm text-slate-500">Loading saved Attempts…</p>
            ) : historyEntries.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No completed Attempts yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Complete any Exam to review your Score, Explanations, and Subject breakdown here.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('exams')}
                  className="icab-btn-dynamic icab-glass-red mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
                >
                  Browse Exams
                </button>
              </div>
            ) : (
              <ul className="mt-5 divide-y divide-slate-200">
                {historyEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 sm:text-base">
                          {entry.exam.examTitle}
                        </h3>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            entry.result.passed
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-rose-200 bg-rose-50 text-rose-800'
                          }`}
                        >
                          {entry.result.passed
                            ? `Passed (≥${formatScore(entry.result.passPercentage)}%)`
                            : `Failed (<${formatScore(entry.result.passPercentage)}%)`}
                        </span>
                        {entry.isRetryAttempt && (
                          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            Retry
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
                        <span>{formatTimestamp(entry.submittedAt)}</span>
                        <span className="font-semibold text-slate-900">
                          Score: {formatScore(entry.result.earnedMarks)} /{' '}
                          {formatScore(entry.result.totalMarks)} (
                          {formatPercentage(entry.result.percentage)})
                        </span>
                        <span>Accuracy: {formatAccuracy(entry.result.accuracy)}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {formatElapsedDuration(entry.timeTakenSeconds)}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onReviewHistory(entry)}
                        className="icab-glass-light inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-medium text-[#212529] transition-all duration-150 hover:-translate-y-px active:translate-y-0"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#495057]" aria-hidden="true" />
                        Review
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          stageExam(
                            entry.exam,
                            entry.overrides,
                            Boolean(entry.isRetryAttempt),
                            {
                              examSlug: entry.examSlug,
                              examId: entry.examId,
                              examKind: entry.examKind,
                              courseSlug: entry.courseSlug,
                              isOfficialExam: entry.isOfficialExam,
                            },
                          )
                        }
                        className="icab-glass-light inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-medium text-[#212529] transition-all duration-150 hover:-translate-y-px active:translate-y-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-[#495057]" aria-hidden="true" />
                        Retake
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHistory(entry.id)}
                        aria-label={`Delete History Entry for ${entry.exam.examTitle}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            </div>
          </section>
        ) : activeTab === 'guide' ? (
          <Suspense fallback={<LazyTabFallback label="Exam Guide" />}>
            <LazyGuideView
              selectedSubjectSlug={activeGuideSubject}
              onSelectSubject={(slug) => {
                setUncontrolledGuideSubject(slug);
                onSelectGuideSubject?.(slug);
              }}
              onBackToOverview={() => {
                setUncontrolledGuideSubject(null);
                if (onBackToGuideOverview) {
                  onBackToGuideOverview();
                } else {
                  setActiveTab('guide');
                }
              }}
              onLaunchExams={(filter) => {
                setUncontrolledGuideSubject(null);
                if (onLaunchExamsFromGuide) {
                  onLaunchExamsFromGuide(filter);
                } else {
                  if (filter) {
                    setSubjectFilter(filter);
                  }
                  setActiveTab('exams');
                }
              }}
            />
          </Suspense>
        ) : (
          <Suspense fallback={<LazyTabFallback label="Course Leaderboards" />}>
            <LazyLeaderboardView
              customExams={customExams}
              initialFocus={leaderboardFocus}
              onBackToExams={() => {
                onChangeLeaderboardFocus?.(null);
                setActiveTab('exams');
              }}
              onSelectCourseExam={async (slug) => {
                setValidationIssues([]);
                try {
                  const issues = await onSelectCAExam(slug);
                  if (issues.length > 0) {
                    setValidationIssues(issues);
                    if (typeof window !== 'undefined') {
                      window.scrollTo({ top: 0, behavior: 'auto' });
                    }
                  }
                  return issues;
                } catch (error) {
                  const fallbackIssues: ValidationIssue[] = [
                    {
                      path: 'exam',
                      message:
                        error instanceof Error
                          ? error.message
                          : 'Could not load this exam.',
                    },
                  ];
                  setValidationIssues(fallbackIssues);
                  if (typeof window !== 'undefined') {
                    window.scrollTo({ top: 0, behavior: 'auto' });
                  }
                  return fallbackIssues;
                }
              }}
              onSelectCustomExam={async (examEntry) => {
                setValidationIssues([]);
                if (onSelectCustomExam) {
                  try {
                    const issues = await onSelectCustomExam(examEntry);
                    if (Array.isArray(issues) && issues.length > 0) {
                      setValidationIssues(issues);
                      if (typeof window !== 'undefined') {
                        window.scrollTo({ top: 0, behavior: 'auto' });
                      }
                    }
                    return issues;
                  } catch (error) {
                    const fallbackIssues: ValidationIssue[] = [
                      {
                        path: 'exam',
                        message:
                          error instanceof Error
                            ? error.message
                            : 'Could not load this exam.',
                      },
                    ];
                    setValidationIssues(fallbackIssues);
                    if (typeof window !== 'undefined') {
                      window.scrollTo({ top: 0, behavior: 'auto' });
                    }
                    return fallbackIssues;
                  }
                } else if (examEntry.exam) {
                  stageExam(examEntry.exam, undefined, false, {
                    examId: examEntry.id,
                    examKind: 'custom',
                    courseSlug: examEntry.courseSlug ?? null,
                    isOfficialExam: Boolean(examEntry.isOfficial),
                  });
                }
              }}
              onBrowseCourseExams={(subject) => {
                setSubjectFilter(subject);
                onChangeLeaderboardFocus?.(null);
                setActiveTab('exams');
              }}
            />
          </Suspense>
        )}
      </main>

      <AppFooter maxWidthClass="max-w-6xl" onOpenGuide={() => setActiveTab('guide')} />

      {/* Start Exam / Overrides Modal */}
      {stagedExam !== null && (
        <Suspense fallback={null}>
          <LazyStartExamModal
            stagedExam={stagedExam}
            saveWarning={customExamSaveWarning}
            onClose={() => onStageExam(null)}
            onStartExam={onStartExam}
          />
        </Suspense>
      )}

      {/* Add Exam Modal */}
      {addExamModalOpen && (
        <Suspense fallback={null}>
          <LazyAddExamModal
            open={addExamModalOpen}
            onClose={() => setAddExamModalOpen(false)}
            onImportExam={handleModalImportExam}
          />
        </Suspense>
      )}

      {/* Delete Custom Exam Confirmation Modal */}
      <ModalDialog
        open={pendingDeleteCustomExam !== null}
        onClose={() => setPendingDeleteCustomExam(null)}
        title="Delete Custom Exam?"
        description="This removes the Custom Exam from your saved library."
        footer={
          <>
            <button
              type="button"
              autoFocus
              onClick={() => setPendingDeleteCustomExam(null)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!pendingDeleteCustomExam) return;
                const id = pendingDeleteCustomExam.id;
                setPendingDeleteCustomExam(null);
                void onDeleteCustomExam(id);
              }}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
            >
              Delete Custom Exam
            </button>
          </>
        }
      >
        {pendingDeleteCustomExam && (
          <p className="text-sm text-slate-700">
            Delete{' '}
            <strong className="font-semibold text-slate-900">
              {getSavedCustomExamSummary(pendingDeleteCustomExam).examTitle}
            </strong>{' '}
            from your Exams library? Past History Entries from completed Attempts will not be affected.
          </p>
        )}
      </ModalDialog>

      {/* Clear All History Confirmation Modal */}
      <ModalDialog
        open={clearHistoryConfirmOpen}
        onClose={() => setClearHistoryConfirmOpen(false)}
        title="Clear all History Entries?"
        description="This permanently removes all saved Attempts and Exam snapshots from this browser."
        footer={
          <>
            <button
              type="button"
              autoFocus
              onClick={() => setClearHistoryConfirmOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setClearHistoryConfirmOpen(false);
                onClearHistory();
              }}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
            >
              Clear All History
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          You currently have{' '}
          <strong className="font-semibold text-slate-900 tabular-nums">
            {historyEntries.length}
          </strong>{' '}
          saved {historyEntries.length === 1 ? 'History Entry' : 'History Entries'}. This action cannot be undone.
        </p>
      </ModalDialog>
    </div>
  );
}
