import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { CLOUDFLARE_API_BASE_URL, isCloudApiEnabled } from './config/api';
import { isOfficialLeaderboardCourse } from './config/leaderboard';
import { CA_EXAMS, loadCAExam } from './data/caExams';
import type { GuideSubjectSlug } from './data/guideData';
import { stripAnswerSecrets, validateExamData } from './domain/parser';
import { buildRetryExam, scoreAttempt } from './domain/scoring';
import {
  clampExamDurationMinutes,
  createDeadline,
  getTimeTakenSeconds,
  isExpired,
} from './domain/timer';
import type {
  ActiveAttempt,
  AnswerValue,
  AttemptExam,
  AutoSubmittedReason,
  Exam,
  ExamOverrides,
  HistoryEntry,
  LeaderboardSubmitOutcome,
  SavedCustomExam,
  ValidationIssue,
} from './domain/types';
import {
  clearActiveAttempt,
  clearActiveResult,
  loadActiveAttempt,
  loadActiveResult,
  saveActiveAttempt,
  saveActiveAttemptProgress,
  saveActiveResult,
} from './storage/activeAttempt';
import {
  deleteCustomExam,
  fetchCloudExamAttempt,
  getLocalCustomExamById,
  listCustomExams,
  loadCachedOfficialExamOverrides,
  saveCustomExam,
  type OfficialExamOverride,
} from './storage/customExamsDb';
import {
  clearHistory,
  deleteHistoryEntry,
  getHistoryEntry,
  listHistory,
  saveHistoryEntry,
} from './storage/historyDb';
import {
  loadSavedStudentName,
  normalizeStudentName,
  startServerAttempt,
  submitLeaderboardScore,
} from './storage/leaderboard';
import {
  buildUrlForRoute,
  initWorkspaceHistory,
  navigateWorkspaceHistory,
  parseRouteFromLocation,
  parseSubjectFilterFromLocation,
  readWorkspaceHistoryState,
  type WorkspaceHistoryState,
  type WorkspaceRoute,
  type WorkspaceTab,
} from './utils/workspaceHistory';
import {
  SetupView,
  type HomeTab,
  type StagedExamState,
} from './views/SetupView';

const ExamView = lazy(() =>
  import('./views/ExamView').then((mod) => ({ default: mod.ExamView })),
);
const ResultView = lazy(() =>
  import('./views/ResultView').then((mod) => ({ default: mod.ResultView })),
);

const BUNDLED_CA_SLUGS = new Set(CA_EXAMS.map((meta) => meta.slug));
const STORAGE_QUOTA_WARNING =
  'Browser storage is full or restricted — your latest progress could not be saved locally. Keep this tab open until you submit.';

function createUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function scrollToTopInstant(): void {
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function isFullExam(exam: Exam | AttemptExam): exam is Exam {
  return validateExamData(exam).ok;
}

function applyOfficialOverrideToExam(
  exam: Exam,
  override: OfficialExamOverride | undefined,
): Exam {
  if (!override) return exam;
  return {
    ...exam,
    ...(override.title.trim() ? { examTitle: override.title.trim() } : {}),
    ...(override.durationMinutes !== undefined && override.durationMinutes > 0
      ? { durationMinutes: clampExamDurationMinutes(override.durationMinutes) }
      : {}),
  };
}

function computeAttemptTimeTakenSeconds(
  attempt: ActiveAttempt,
  submittedAt: number,
  reason: AutoSubmittedReason | null,
): number {
  return reason !== null
    ? Math.max(0, Math.round(attempt.overrides.durationMinutes * 60))
    : getTimeTakenSeconds(
        attempt.startedAt,
        submittedAt,
        attempt.overrides.durationMinutes,
      );
}

function buildHistoryEntryFromAttempt(
  attempt: ActiveAttempt,
  fullExam: Exam,
  submittedAt: number,
  reason: AutoSubmittedReason | null,
): HistoryEntry {
  const timeTakenSeconds = computeAttemptTimeTakenSeconds(
    attempt,
    submittedAt,
    reason,
  );

  const result = scoreAttempt(
    fullExam,
    attempt.answers,
    attempt.overrides.passPercentage,
  );

  const entry: HistoryEntry = {
    id: attempt.attemptId,
    exam: fullExam,
    ...(attempt.examSlug ? { examSlug: attempt.examSlug } : {}),
    ...(attempt.examId ? { examId: attempt.examId } : {}),
    ...(attempt.examKind ? { examKind: attempt.examKind } : {}),
    ...(attempt.courseSlug !== undefined
      ? { courseSlug: attempt.courseSlug }
      : {}),
    ...(attempt.isOfficialExam !== undefined
      ? { isOfficialExam: attempt.isOfficialExam }
      : {}),
    ...(attempt.studentName ? { studentName: attempt.studentName } : {}),
    answers: { ...attempt.answers },
    flaggedIds: [...attempt.flaggedIds],
    overrides: { ...attempt.overrides },
    startedAt: attempt.startedAt,
    submittedAt,
    timeTakenSeconds,
    autoSubmittedReason: reason,
    result,
  };

  if (attempt.isRetryAttempt) {
    entry.isRetryAttempt = true;
  }

  return entry;
}

interface InitialBootState {
  activeAttempt: ActiveAttempt | null;
  activeResult: HistoryEntry | null;
  expiredAttemptToFinalize: ActiveAttempt | null;
}

function computeInitialBootState(): InitialBootState {
  const savedAttempt = loadActiveAttempt();
  if (savedAttempt) {
    const now = Date.now();
    if (isExpired(savedAttempt.endsAt, now)) {
      return {
        activeAttempt: null,
        activeResult: null,
        expiredAttemptToFinalize: savedAttempt,
      };
    }

    return {
      activeAttempt: savedAttempt,
      activeResult: null,
      expiredAttemptToFinalize: null,
    };
  }

  const savedResult = loadActiveResult();
  if (savedResult) {
    return {
      activeAttempt: null,
      activeResult: savedResult,
      expiredAttemptToFinalize: null,
    };
  }

  return {
    activeAttempt: null,
    activeResult: null,
    expiredAttemptToFinalize: null,
  };
}

function resolveOverrides(
  exam: Pick<Exam, 'durationMinutes' | 'passPercentage'>,
  overrides?: Partial<ExamOverrides>,
): ExamOverrides {
  const passPercentage = overrides?.passPercentage ?? exam.passPercentage;
  return {
    durationMinutes: clampExamDurationMinutes(
      overrides?.durationMinutes ?? exam.durationMinutes,
    ),
    ...(passPercentage !== undefined ? { passPercentage } : {}),
  };
}

function ViewLoadingFallback({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-[#f4f5f7] px-4 text-[#212529]"
    >
      <div className="flex items-center gap-3 rounded-xl border border-[#d7dfe7] bg-white px-5 py-4 text-sm font-medium text-[#212529] shadow-2xs">
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-[#00629E] border-t-transparent"
        />
        <span>{label}</span>
      </div>
    </div>
  );
}

interface PendingGoState {
  gen: number;
  expectedTab: WorkspaceTab;
  wantsExams: boolean;
  requestedFilter: string | null;
}

interface ExpiredFinalizationResult {
  entry?: HistoryEntry;
  outcome?: LeaderboardSubmitOutcome | null;
  historySaveWarning?: string | null;
  storageWarning?: string | null;
  error?: string;
}

export function App() {
  const [bootState] = useState<InitialBootState>(() => computeInitialBootState());
  const [activeAttempt, setActiveAttempt] = useState<ActiveAttempt | null>(
    bootState.activeAttempt,
  );
  const [activeResult, setActiveResult] = useState<HistoryEntry | null>(
    bootState.activeResult,
  );
  const [pendingExpiredAttempt, setPendingExpiredAttempt] =
    useState<ActiveAttempt | null>(bootState.expiredAttemptToFinalize);
  const [isFinalizingExpired, setIsFinalizingExpired] = useState<boolean>(
    bootState.expiredAttemptToFinalize !== null,
  );
  const [isSubmittingAttempt, setIsSubmittingAttempt] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const [stagedExam, setStagedExam] = useState<StagedExamState | null>(null);
  const [initialRoute] = useState<WorkspaceRoute>(() =>
    typeof window === 'undefined'
      ? { tab: 'exams', guideSubject: null }
      : parseRouteFromLocation(window.location.search),
  );
  const [setupViewTab, setSetupViewTab] = useState<HomeTab>(initialRoute.tab);
  const [guideSubject, setGuideSubject] = useState<GuideSubjectSlug | null>(
    initialRoute.guideSubject,
  );
  const [subjectFilter, setSubjectFilter] = useState<string>(() =>
    typeof window === 'undefined'
      ? 'All'
      : (parseSubjectFilterFromLocation(window.location.search) ?? 'All'),
  );
  const [leaderboardFocus, setLeaderboardFocus] = useState<{
    courseSlug?: string | null;
    examId?: string;
  } | null>(null);
  const [leaderboardOutcome, setLeaderboardOutcome] =
    useState<LeaderboardSubmitOutcome | null>(null);

  const [customExams, setCustomExams] = useState<SavedCustomExam[]>([]);
  const [officialExamOverrides, setOfficialExamOverrides] = useState<
    Record<string, OfficialExamOverride>
  >(() =>
    isCloudApiEnabled(CLOUDFLARE_API_BASE_URL)
      ? loadCachedOfficialExamOverrides()
      : {},
  );
  const [customExamsLoading, setCustomExamsLoading] = useState(true);
  const [customExamSaveWarning, setCustomExamSaveWarning] = useState<
    string | null
  >(null);

  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [historyAvailable, setHistoryAvailable] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | undefined>(
    undefined,
  );
  const [historySaveWarning, setHistorySaveWarning] = useState<string | null>(
    null,
  );

  // Refs for synchronous access across async flows & popstate handlers
  const activeAttemptRef = useRef<ActiveAttempt | null>(activeAttempt);
  activeAttemptRef.current = activeAttempt;

  const activeResultRef = useRef<HistoryEntry | null>(activeResult);
  activeResultRef.current = activeResult;

  const officialOverridesRef = useRef<Record<string, OfficialExamOverride>>(
    officialExamOverrides,
  );
  officialOverridesRef.current = officialExamOverrides;

  const customExamsRef = useRef<SavedCustomExam[]>(customExams);
  customExamsRef.current = customExams;

  /**
   * Holds full local Exam key in memory ONLY for local/bundled/retry exams.
   * Cloud exams (`examSource === 'cloud'`) NEVER populate this ref.
   */
  const activeLocalExamRef = useRef<{ attemptId: string; exam: Exam } | null>(
    null,
  );

  /** Tracks source metadata of the currently staged exam for startFreshAttempt. */
  const stagedMetaRef = useRef<{
    examSource: 'bundled' | 'cloud' | 'local';
    fullLocalExam: Exam | null;
    retryFromHistoryId?: string;
  } | null>(null);

  const isSubmittingRef = useRef(false);
  const customExamsRequestIdRef = useRef(0);

  const pendingAttemptTokenRef = useRef<{
    attemptId: string;
    promise: Promise<string | null>;
  } | null>(null);

  const expiredFinalizationRef = useRef<{
    attemptId: string;
    promise: Promise<ExpiredFinalizationResult>;
  } | null>(null);

  const workspaceStateRef = useRef<WorkspaceHistoryState>(
    initWorkspaceHistory(initialRoute),
  );
  const navGenerationRef = useRef(0);
  const pendingGoRef = useRef<PendingGoState | null>(null);
  const supersededGoCountRef = useRef(0);
  const resultPushedHistoryRef = useRef(false);

  // Sync browser history on boot (preserving URL hash) & handle popstate safely
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const hasActiveAttemptOnBoot = activeAttemptRef.current !== null;
    const bootHash = window.location.hash;
    const normalized = hasActiveAttemptOnBoot
      ? initWorkspaceHistory({ tab: 'exams', guideSubject: null })
      : readWorkspaceHistoryState(window.history.state, window.location.search);

    workspaceStateRef.current = normalized;
    setSetupViewTab(normalized.tab);
    setGuideSubject(normalized.guideSubject);
    window.history.replaceState(
      normalized,
      '',
      buildUrlForRoute(
        { tab: normalized.tab, guideSubject: normalized.guideSubject },
        { hash: hasActiveAttemptOnBoot ? '' : bootHash },
      ),
    );

    const handlePopState = (event: PopStateEvent) => {
      // 1. Protect active ExamView against accidental Back navigation
      if (activeAttemptRef.current !== null) {
        const cleanExams = initWorkspaceHistory({
          tab: 'exams',
          guideSubject: null,
        });
        workspaceStateRef.current = cleanExams;
        window.history.replaceState(
          cleanExams,
          '',
          buildUrlForRoute({ tab: 'exams', guideSubject: null }),
        );
        return;
      }

      // 2. Ignore stale popstate events from superseded async history.go calls
      if (supersededGoCountRef.current > 0) {
        supersededGoCountRef.current -= 1;
        window.history.replaceState(
          workspaceStateRef.current,
          '',
          buildUrlForRoute({
            tab: workspaceStateRef.current.tab,
            guideSubject: workspaceStateRef.current.guideSubject,
          }),
        );
        return;
      }

      const rawState = event.state as Record<string, unknown> | null;
      const isResultState = Boolean(rawState && rawState.__caResultView === true);

      // 3. Close ResultView cleanly when navigating back out of a History review
      if (activeResultRef.current !== null && !isResultState) {
        resultPushedHistoryRef.current = false;
        clearActiveResult();
        activeResultRef.current = null;
        setActiveResult(null);
        setLeaderboardOutcome(null);
        setHistorySaveWarning(null);
      }

      const state = readWorkspaceHistoryState(
        event.state,
        window.location.search,
      );
      const pendingGo = pendingGoRef.current;
      pendingGoRef.current = null;

      if (pendingGo && pendingGo.gen === navGenerationRef.current) {
        if (pendingGo.wantsExams && state.tab !== 'exams') {
          const examsState = initWorkspaceHistory({
            tab: 'exams',
            guideSubject: null,
          });
          window.history.replaceState(
            examsState,
            '',
            buildUrlForRoute({ tab: 'exams', guideSubject: null }),
          );
          workspaceStateRef.current = examsState;
          setLeaderboardFocus(null);
          setSetupViewTab('exams');
          setGuideSubject(null);
        } else {
          workspaceStateRef.current = state;
          if (state.tab !== 'leaderboard') {
            setLeaderboardFocus(null);
          }
          setSetupViewTab(state.tab);
          setGuideSubject(state.guideSubject);
        }

        if (pendingGo.requestedFilter !== null) {
          setSubjectFilter(pendingGo.requestedFilter);
        }
        return;
      }

      workspaceStateRef.current = state;
      if (state.tab !== 'leaderboard') {
        setLeaderboardFocus(null);
      }
      setSetupViewTab(state.tab);
      setGuideSubject(state.guideSubject);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const navigateWorkspace = useCallback(
    (
      target: WorkspaceRoute,
      options?: { subjectFilter?: string; scrollToTop?: boolean },
    ) => {
      const normalizedTarget: WorkspaceRoute = {
        tab: target.tab,
        guideSubject: target.tab === 'guide' ? target.guideSubject : null,
      };

      if (normalizedTarget.tab !== 'leaderboard') {
        setLeaderboardFocus(null);
      }

      if (typeof window === 'undefined') {
        setSetupViewTab(normalizedTarget.tab);
        setGuideSubject(normalizedTarget.guideSubject);
        if (options?.subjectFilter !== undefined) {
          setSubjectFilter(options.subjectFilter);
        }
        return;
      }

      const current = workspaceStateRef.current;
      const hadPushedResult = resultPushedHistoryRef.current;
      resultPushedHistoryRef.current = false;

      const { nextState, method, delta } = navigateWorkspaceHistory(
        current,
        normalizedTarget,
      );

      if (method === 'noop') {
        if (hadPushedResult) {
          window.history.replaceState(
            current,
            '',
            buildUrlForRoute({
              tab: current.tab,
              guideSubject: current.guideSubject,
            }),
          );
        }
        if (options?.subjectFilter !== undefined) {
          setSubjectFilter(options.subjectFilter);
        }
        if (options?.scrollToTop) {
          scrollToTopInstant();
        }
        return;
      }

      if (pendingGoRef.current !== null) {
        supersededGoCountRef.current += 1;
        pendingGoRef.current = null;
      }

      if (method === 'go' && delta !== undefined) {
        const gen = ++navGenerationRef.current;
        const adjustedDelta = hadPushedResult ? delta - 1 : delta;
        pendingGoRef.current = {
          gen,
          expectedTab: nextState.tab,
          wantsExams: normalizedTarget.tab === 'exams',
          requestedFilter: options?.subjectFilter ?? null,
        };
        workspaceStateRef.current = nextState;
        setSetupViewTab(nextState.tab);
        setGuideSubject(nextState.guideSubject);
        if (options?.subjectFilter !== undefined) {
          setSubjectFilter(options.subjectFilter);
        }
        if (options?.scrollToTop) {
          scrollToTopInstant();
        }
        window.history.go(adjustedDelta);
        return;
      }

      navGenerationRef.current += 1;
      const url = buildUrlForRoute({
        tab: nextState.tab,
        guideSubject: nextState.guideSubject,
      });
      if (method === 'push' && !hadPushedResult) {
        window.history.pushState(nextState, '', url);
      } else {
        window.history.replaceState(nextState, '', url);
      }
      workspaceStateRef.current = nextState;
      setSetupViewTab(nextState.tab);
      setGuideSubject(nextState.guideSubject);
      if (options?.subjectFilter !== undefined) {
        setSubjectFilter(options.subjectFilter);
      }
      if (options?.scrollToTop) {
        scrollToTopInstant();
      }
    },
    [],
  );

  const refreshHistory = useCallback(async () => {
    const res = await listHistory();
    setHistoryEntries(res.entries);
    setHistoryAvailable(res.available);
    setHistoryError(res.error);
    setHistoryLoading(false);
  }, []);

  const refreshCustomExams = useCallback(async () => {
    const requestId = ++customExamsRequestIdRef.current;
    const res = await listCustomExams();
    if (requestId !== customExamsRequestIdRef.current) return;
    setCustomExams(res.exams);
    setOfficialExamOverrides(res.officialOverrides ?? {});
    setCustomExamsLoading(false);
  }, []);

  const persistHistoryEntry = useCallback(
    async (entry: HistoryEntry) => {
      const res = await saveHistoryEntry(entry);
      if (!res.ok) {
        setHistoryAvailable(res.available);
        setHistorySaveWarning(
          'Could not save this Attempt to local History (IndexedDB unavailable). You can still review your full result here.',
        );
      } else {
        setHistorySaveWarning(null);
        await refreshHistory();
      }
    },
    [refreshHistory],
  );

  const requestServerAttemptTokenForAttempt = useCallback(
    (attempt: ActiveAttempt): Promise<string | null> | null => {
      if (!isCloudApiEnabled(CLOUDFLARE_API_BASE_URL)) return null;
      if (attempt.isRetryAttempt) return null;

      const targetExamId = attempt.examId ?? attempt.examSlug;
      if (!targetExamId) return null;

      const isCloudExam = attempt.examSource === 'cloud';
      if (!isCloudExam && !attempt.studentName) return null;

      const targetAttemptId = attempt.attemptId;
      const tokenPromise = startServerAttempt({
        examId: targetExamId,
        examKind: attempt.examKind,
        courseSlug: attempt.courseSlug,
        studentName: attempt.studentName,
        durationMinutes: attempt.overrides.durationMinutes,
        anonymous: isCloudExam && !attempt.studentName,
      }).then((token) => {
        if (token) {
          const latest = activeAttemptRef.current;
          if (latest && latest.attemptId === targetAttemptId) {
            const withToken: ActiveAttempt = {
              ...latest,
              serverAttemptToken: token,
            };
            const saved = saveActiveAttemptProgress(withToken);
            if (!saved) {
              setStorageWarning(STORAGE_QUOTA_WARNING);
            }
            activeAttemptRef.current = withToken;
            setActiveAttempt(withToken);
          }
        }
        return token;
      });

      pendingAttemptTokenRef.current = {
        attemptId: targetAttemptId,
        promise: tokenPromise,
      };
      return tokenPromise;
    },
    [],
  );

  const resolveLocalFullExamForAttempt = useCallback(
    async (attempt: ActiveAttempt): Promise<Exam | null> => {
      if (attempt.examSource === 'cloud') {
        return null;
      }

      if (activeLocalExamRef.current?.attemptId === attempt.attemptId) {
        return activeLocalExamRef.current.exam;
      }

      if (attempt.isRetryAttempt && attempt.retryFromHistoryId) {
        const histRes = await getHistoryEntry(attempt.retryFromHistoryId);
        if (histRes.entry) {
          const rebuilt = buildRetryExam(
            histRes.entry.exam,
            histRes.entry.answers,
            histRes.entry.overrides.durationMinutes,
          );
          if (rebuilt) {
            activeLocalExamRef.current = {
              attemptId: attempt.attemptId,
              exam: rebuilt,
            };
            return rebuilt;
          }
        }
      }

      if (attempt.examSlug && BUNDLED_CA_SLUGS.has(attempt.examSlug)) {
        const loaded = await loadCAExam(attempt.examSlug);
        if (loaded.ok) {
          const withOverride = applyOfficialOverrideToExam(
            loaded.exam,
            officialOverridesRef.current[attempt.examSlug],
          );
          activeLocalExamRef.current = {
            attemptId: attempt.attemptId,
            exam: withOverride,
          };
          return withOverride;
        }
      }

      const lookupIds = [attempt.examId, attempt.examSlug].filter(
        (id): id is string => typeof id === 'string' && id.length > 0,
      );
      for (const lookupId of lookupIds) {
        const stored = await getLocalCustomExamById(lookupId);
        if (stored?.exam) {
          activeLocalExamRef.current = {
            attemptId: attempt.attemptId,
            exam: stored.exam,
          };
          return stored.exam;
        }
      }

      return null;
    },
    [],
  );

  const finalizeExpiredAttempt = useCallback(
    async (attempt: ActiveAttempt): Promise<ExpiredFinalizationResult> => {
      const submittedAt = Date.now();
      const timeTakenSeconds = computeAttemptTimeTakenSeconds(
        attempt,
        submittedAt,
        'expired-on-reload',
      );

      const localFullExam = await resolveLocalFullExamForAttempt(attempt);

      if (localFullExam) {
        const entry = buildHistoryEntryFromAttempt(
          attempt,
          localFullExam,
          submittedAt,
          'expired-on-reload',
        );
        const resultSaved = saveActiveResult(entry);
        clearActiveAttempt();
        activeLocalExamRef.current = null;
        const saveRes = await saveHistoryEntry(entry);

        const outcome = await submitLeaderboardScore({
          examId: entry.examId ?? entry.examSlug,
          examKind: entry.examKind,
          isOfficial: entry.isOfficialExam,
          examTitle: entry.exam.examTitle,
          courseSlug: entry.courseSlug ?? entry.examSlug,
          studentName: entry.studentName,
          serverAttemptToken: attempt.serverAttemptToken,
          answers: attempt.answers,
          earnedMarks: entry.result.earnedMarks,
          totalMarks: entry.result.totalMarks,
          percentage: entry.result.percentage,
          timeTakenSeconds: entry.timeTakenSeconds,
          submittedAt: entry.submittedAt,
          isRetryAttempt: entry.isRetryAttempt,
        });

        return {
          entry,
          outcome,
          historySaveWarning: !saveRes.ok
            ? 'Could not save this Attempt to local History (IndexedDB unavailable). You can still review your full result here.'
            : null,
          storageWarning: resultSaved ? null : STORAGE_QUOTA_WARNING,
        };
      }

      // Cloud / server-graded expired-on-reload attempt: await server grading + reviewExam
      let serverAttemptToken = attempt.serverAttemptToken;
      if (!serverAttemptToken && isCloudApiEnabled(CLOUDFLARE_API_BASE_URL)) {
        const targetExamId = attempt.examId ?? attempt.examSlug;
        if (targetExamId) {
          serverAttemptToken =
            (await startServerAttempt({
              examId: targetExamId,
              examKind: attempt.examKind,
              courseSlug: attempt.courseSlug,
              studentName: attempt.studentName,
              durationMinutes: attempt.overrides.durationMinutes,
              anonymous: true,
            })) ?? undefined;
        }
      }

      const outcome = await submitLeaderboardScore({
        examId: attempt.examId ?? attempt.examSlug,
        examKind: attempt.examKind,
        isOfficial: attempt.isOfficialExam,
        examTitle: attempt.exam.examTitle,
        courseSlug: attempt.courseSlug ?? attempt.examSlug,
        studentName: attempt.studentName,
        serverAttemptToken,
        answers: attempt.answers,
        timeTakenSeconds,
        submittedAt,
        isRetryAttempt: attempt.isRetryAttempt,
        anonymous: !attempt.studentName,
        requireServerGrading: true,
      });

      if (outcome.status === 'error' || !outcome.reviewExam) {
        return {
          error:
            outcome.message ||
            'Could not grade your expired cloud exam right now. Please check your internet connection and retry.',
        };
      }

      const entry = buildHistoryEntryFromAttempt(
        attempt,
        outcome.reviewExam,
        submittedAt,
        'expired-on-reload',
      );
      const resultSaved = saveActiveResult(entry);
      clearActiveAttempt();
      const saveRes = await saveHistoryEntry(entry);

      return {
        entry,
        outcome,
        historySaveWarning: !saveRes.ok
          ? 'Could not save this Attempt to local History (IndexedDB unavailable). You can still review your full result here.'
          : null,
        storageWarning: resultSaved ? null : STORAGE_QUOTA_WARNING,
      };
    },
    [resolveLocalFullExamForAttempt],
  );

  // Initial History + Custom Exams load, mid-attempt reload recovery, and expired-on-reload finalization
  useEffect(() => {
    let cancelled = false;

    async function syncOnMount() {
      const expiredAttempt = bootState.expiredAttemptToFinalize;
      if (expiredAttempt) {
        if (
          !expiredFinalizationRef.current ||
          expiredFinalizationRef.current.attemptId !== expiredAttempt.attemptId
        ) {
          expiredFinalizationRef.current = {
            attemptId: expiredAttempt.attemptId,
            promise: finalizeExpiredAttempt(expiredAttempt),
          };
        }

        const finalRes = await expiredFinalizationRef.current.promise;
        if (!cancelled) {
          setIsFinalizingExpired(false);
          if (finalRes.entry) {
            setPendingExpiredAttempt(null);
            activeResultRef.current = finalRes.entry;
            setActiveResult(finalRes.entry);
            setLeaderboardOutcome(finalRes.outcome ?? null);
            setHistorySaveWarning(finalRes.historySaveWarning ?? null);
            if (finalRes.storageWarning) {
              setStorageWarning(finalRes.storageWarning);
            }
          } else if (finalRes.error) {
            setSubmitError(finalRes.error);
          }
        }
      } else if (bootState.activeAttempt) {
        const resumed = bootState.activeAttempt;
        // Silently re-hydrate local grading key if reloaded mid-attempt on a local/bundled/retry exam
        void resolveLocalFullExamForAttempt(resumed);
        // Retry issuing server attempt token if missing after reload
        if (!resumed.serverAttemptToken) {
          void requestServerAttemptTokenForAttempt(resumed);
        }
      }

      const customReqId = ++customExamsRequestIdRef.current;
      const [historyRes, customRes] = await Promise.all([
        listHistory(),
        listCustomExams(),
      ]);

      if (!cancelled) {
        setHistoryEntries(historyRes.entries);
        setHistoryAvailable(historyRes.available);
        setHistoryError(historyRes.error);
        setHistoryLoading(false);

        if (customReqId === customExamsRequestIdRef.current) {
          setCustomExams(customRes.exams);
          setOfficialExamOverrides(customRes.officialOverrides ?? {});
          setCustomExamsLoading(false);
        }
      }
    }

    void syncOnMount();
    return () => {
      cancelled = true;
    };
  }, [
    bootState.activeAttempt,
    bootState.expiredAttemptToFinalize,
    finalizeExpiredAttempt,
    requestServerAttemptTokenForAttempt,
    resolveLocalFullExamForAttempt,
  ]);

  const stageLoadedExam = useCallback(
    (
      exam: Exam | AttemptExam,
      overrides?: Partial<ExamOverrides>,
      isRetry = false,
      meta?: {
        examSlug?: string;
        examId?: string;
        examKind?: 'official' | 'custom';
        courseSlug?: string | null;
        isOfficialExam?: boolean;
        examSource?: 'bundled' | 'cloud' | 'local';
        retryFromHistoryId?: string;
      },
    ) => {
      const inferredSource: 'bundled' | 'cloud' | 'local' =
        meta?.examSource ??
        (meta?.examSlug && BUNDLED_CA_SLUGS.has(meta.examSlug)
          ? 'bundled'
          : isFullExam(exam)
            ? 'local'
            : 'cloud');

      stagedMetaRef.current = {
        examSource: inferredSource,
        fullLocalExam:
          inferredSource !== 'cloud' && isFullExam(exam) ? exam : null,
        retryFromHistoryId: meta?.retryFromHistoryId,
      };

      setStagedExam({
        exam,
        ...(meta?.examSlug ? { examSlug: meta.examSlug } : {}),
        ...(meta?.examId ? { examId: meta.examId } : {}),
        ...(meta?.examKind ? { examKind: meta.examKind } : {}),
        ...(meta?.courseSlug !== undefined
          ? { courseSlug: meta.courseSlug }
          : {}),
        ...(meta?.isOfficialExam !== undefined
          ? { isOfficialExam: meta.isOfficialExam }
          : {}),
        overrides: resolveOverrides(exam, overrides),
        isRetryAttempt: isRetry,
      });
    },
    [],
  );

  const handleStageExam = useCallback((staged: StagedExamState | null) => {
    if (staged === null) {
      setCustomExamSaveWarning(null);
      stagedMetaRef.current = null;
    } else {
      const inferredSource: 'bundled' | 'cloud' | 'local' =
        staged.examSlug && BUNDLED_CA_SLUGS.has(staged.examSlug)
          ? 'bundled'
          : isFullExam(staged.exam)
            ? 'local'
            : 'cloud';
      stagedMetaRef.current = {
        examSource: inferredSource,
        fullLocalExam:
          inferredSource !== 'cloud' && isFullExam(staged.exam)
            ? staged.exam
            : null,
      };
    }
    setStagedExam(staged);
  }, []);

  const handleSelectCAExam = useCallback(
    async (slug: string): Promise<ValidationIssue[]> => {
      setCustomExamSaveWarning(null);
      const result = await loadCAExam(slug);
      if (result.ok) {
        const examWithOverrides = applyOfficialOverrideToExam(
          result.exam,
          officialOverridesRef.current[slug],
        );
        stageLoadedExam(examWithOverrides, undefined, false, {
          examSlug: slug,
          examId: slug,
          examKind: 'official',
          courseSlug: slug,
          isOfficialExam: true,
          examSource: 'bundled',
        });
        return [];
      }
      return result.issues;
    },
    [stageLoadedExam],
  );

  const handleImportCustomExam = useCallback(
    async (exam: Exam, addedBy: string) => {
      const normalizedAuthor = normalizeStudentName(addedBy) || 'Anonymous';
      const entry: SavedCustomExam = {
        id: createUniqueId('custom-exam'),
        exam,
        addedAt: Date.now(),
        addedBy: normalizedAuthor,
      };
      const saveRes = await saveCustomExam(entry);
      const persistedEntry = saveRes.savedEntry ?? entry;
      if (saveRes.ok) {
        if (saveRes.cloudWarning) {
          setCustomExamSaveWarning(
            `Saved on this device only — shared cloud upload failed (${saveRes.cloudWarning}).`,
          );
        } else {
          setCustomExamSaveWarning(null);
        }
        await refreshCustomExams();
      } else {
        setCustomExamSaveWarning(
          'Could not save this Custom Exam permanently (Cloudflare D1 and local storage unavailable). You can still start this one-off Attempt now.',
        );
      }

      const isCloudSaved =
        saveRes.ok &&
        persistedEntry.source === 'cloud' &&
        isCloudApiEnabled(CLOUDFLARE_API_BASE_URL);

      stageLoadedExam(
        isCloudSaved ? stripAnswerSecrets(exam) : exam,
        undefined,
        false,
        {
          examId: persistedEntry.id,
          examKind: 'custom',
          courseSlug: persistedEntry.courseSlug ?? null,
          isOfficialExam: Boolean(persistedEntry.isOfficial),
          examSource: isCloudSaved ? 'cloud' : 'local',
        },
      );
    },
    [refreshCustomExams, stageLoadedExam],
  );

  const handleSelectCustomExam = useCallback(
    async (entry: SavedCustomExam): Promise<ValidationIssue[]> => {
      setCustomExamSaveWarning(null);

      if (entry.source === 'cloud') {
        if (isCloudApiEnabled(CLOUDFLARE_API_BASE_URL)) {
          const fetched = await fetchCloudExamAttempt(entry.id);
          if (!fetched.ok) {
            return [{ path: 'root', message: fetched.error }];
          }
          stageLoadedExam(fetched.exam, undefined, false, {
            examId: entry.id,
            examKind: 'custom',
            courseSlug:
              fetched.courseSlug !== undefined
                ? fetched.courseSlug
                : (entry.courseSlug ?? null),
            isOfficialExam:
              fetched.isOfficial !== undefined
                ? fetched.isOfficial
                : Boolean(entry.isOfficial),
            examSource: 'cloud',
          });
          return [];
        }

        if (!entry.exam) {
          return [
            {
              path: 'root',
              message:
                'This shared cloud exam requires an internet connection to load.',
            },
          ];
        }
      }

      let localExam = entry.exam;
      if (!localExam) {
        const stored = await getLocalCustomExamById(entry.id);
        localExam = stored?.exam;
      }
      if (!localExam) {
        return [
          {
            path: 'root',
            message: 'Could not load this Custom Exam from local storage.',
          },
        ];
      }

      stageLoadedExam(localExam, undefined, false, {
        examId: entry.id,
        examKind: 'custom',
        courseSlug: entry.courseSlug ?? null,
        isOfficialExam: Boolean(entry.isOfficial),
        examSource: 'local',
      });
      return [];
    },
    [stageLoadedExam],
  );

  const handleDeleteCustomExam = useCallback(
    async (id: string) => {
      await deleteCustomExam(id);
      await refreshCustomExams();
    },
    [refreshCustomExams],
  );

  const startFreshAttempt = useCallback(
    (
      exam: Exam | AttemptExam,
      overrides: ExamOverrides,
      isRetryAttempt?: boolean,
      meta?: {
        examSlug?: string;
        examId?: string;
        examKind?: 'official' | 'custom';
        courseSlug?: string | null;
        isOfficialExam?: boolean;
        studentName?: string;
      },
    ) => {
      const startedAt = Date.now();
      const normalizedOverrides = resolveOverrides(exam, overrides);
      const studentName =
        meta?.studentName ?? (loadSavedStudentName() || undefined);
      const effectiveExamId = meta?.examId ?? meta?.examSlug;
      const effectiveCourseSlug =
        meta?.courseSlug !== undefined
          ? meta.courseSlug
          : isOfficialLeaderboardCourse(meta?.examSlug)
            ? meta.examSlug
            : undefined;
      const effectiveExamKind =
        meta?.examKind ??
        (isOfficialLeaderboardCourse(meta?.examSlug) ? 'official' : undefined);
      const effectiveIsOfficial =
        meta?.isOfficialExam ?? isOfficialLeaderboardCourse(meta?.examSlug);

      const stagedInfo = stagedMetaRef.current;
      const examSource: 'bundled' | 'cloud' | 'local' = isRetryAttempt
        ? 'local'
        : stagedInfo?.examSource ??
          (meta?.examSlug && BUNDLED_CA_SLUGS.has(meta.examSlug)
            ? 'bundled'
            : isFullExam(exam)
              ? 'local'
              : 'cloud');

      const attemptId = createUniqueId('attempt');
      const fullLocalExam =
        examSource === 'cloud'
          ? null
          : isFullExam(exam)
            ? exam
            : stagedInfo?.fullLocalExam ?? null;

      activeLocalExamRef.current = fullLocalExam
        ? { attemptId, exam: fullLocalExam }
        : null;

      const strippedExam: AttemptExam = isFullExam(exam)
        ? stripAnswerSecrets(exam)
        : exam;

      const attempt: ActiveAttempt = {
        attemptId,
        exam: strippedExam,
        ...(meta?.examSlug ? { examSlug: meta.examSlug } : {}),
        ...(effectiveExamId ? { examId: effectiveExamId } : {}),
        ...(effectiveExamKind ? { examKind: effectiveExamKind } : {}),
        examSource,
        ...(effectiveCourseSlug !== undefined
          ? { courseSlug: effectiveCourseSlug }
          : {}),
        ...(effectiveIsOfficial !== undefined
          ? { isOfficialExam: effectiveIsOfficial }
          : {}),
        ...(studentName ? { studentName } : {}),
        overrides: normalizedOverrides,
        startedAt,
        endsAt: createDeadline(startedAt, normalizedOverrides.durationMinutes),
        answers: {},
        flaggedIds: [],
        currentQuestionIndex: 0,
        ...(isRetryAttempt ? { isRetryAttempt: true } : {}),
        ...(isRetryAttempt && stagedInfo?.retryFromHistoryId
          ? { retryFromHistoryId: stagedInfo.retryFromHistoryId }
          : {}),
      };

      clearActiveResult();
      activeResultRef.current = null;
      const saved = saveActiveAttempt(attempt);
      setStorageWarning(saved ? null : STORAGE_QUOTA_WARNING);

      // Clear ?tab= from URL when entering ExamView
      if (typeof window !== 'undefined') {
        const cleanBase = initWorkspaceHistory({
          tab: 'exams',
          guideSubject: null,
        });
        workspaceStateRef.current = cleanBase;
        resultPushedHistoryRef.current = false;
        window.history.replaceState(
          cleanBase,
          '',
          buildUrlForRoute({ tab: 'exams', guideSubject: null }),
        );
        setSetupViewTab('exams');
        setGuideSubject(null);
      }

      activeAttemptRef.current = attempt;
      stagedMetaRef.current = null;
      setActiveResult(null);
      setLeaderboardOutcome(null);
      setHistorySaveWarning(null);
      setCustomExamSaveWarning(null);
      setSubmitError(null);
      setStagedExam(null);
      setActiveAttempt(attempt);
      scrollToTopInstant();

      if (!requestServerAttemptTokenForAttempt(attempt)) {
        pendingAttemptTokenRef.current = null;
      }
    },
    [requestServerAttemptTokenForAttempt],
  );

  const updateActiveAttempt = useCallback(
    (updater: (current: ActiveAttempt) => ActiveAttempt) => {
      const current = activeAttemptRef.current;
      if (!current) return;
      const next = updater(current);
      if (next === current) return;
      const saved = saveActiveAttemptProgress(next);
      if (!saved) {
        setStorageWarning(STORAGE_QUOTA_WARNING);
      }
      activeAttemptRef.current = next;
      setActiveAttempt(next);
    },
    [],
  );

  const handleUpdateAnswer = useCallback(
    (questionId: number, answer: AnswerValue) => {
      updateActiveAttempt((current) => ({
        ...current,
        answers: {
          ...current.answers,
          [questionId]: answer,
        },
      }));
    },
    [updateActiveAttempt],
  );

  const handleClearAnswer = useCallback(
    (questionId: number) => {
      updateActiveAttempt((current) => {
        if (!Object.hasOwn(current.answers, questionId)) return current;
        const { [questionId]: _removed, ...rest } = current.answers;
        return {
          ...current,
          answers: rest,
        };
      });
    },
    [updateActiveAttempt],
  );

  const handleToggleFlag = useCallback(
    (questionId: number) => {
      updateActiveAttempt((current) => {
        const exists = current.flaggedIds.includes(questionId);
        const flaggedIds = exists
          ? current.flaggedIds.filter((id) => id !== questionId)
          : [...current.flaggedIds, questionId];
        return {
          ...current,
          flaggedIds,
        };
      });
    },
    [updateActiveAttempt],
  );

  const handleChangeQuestionIndex = useCallback(
    (index: number) => {
      updateActiveAttempt((current) => {
        if (current.currentQuestionIndex === index) return current;
        return {
          ...current,
          currentQuestionIndex: index,
        };
      });
    },
    [updateActiveAttempt],
  );

  const finalizeActiveAttempt = useCallback(
    (reason: AutoSubmittedReason | null) => {
      const current = activeAttemptRef.current;
      if (!current || isSubmittingRef.current) return;

      const submittedAt = Date.now();
      const pendingToken = pendingAttemptTokenRef.current;
      pendingAttemptTokenRef.current = null;

      // Fast synchronous path when full local Exam key is already in memory
      const inMemoryLocalExam =
        current.examSource !== 'cloud' &&
        activeLocalExamRef.current?.attemptId === current.attemptId
          ? activeLocalExamRef.current.exam
          : null;

      if (inMemoryLocalExam) {
        const entry = buildHistoryEntryFromAttempt(
          current,
          inMemoryLocalExam,
          submittedAt,
          reason,
        );
        clearActiveAttempt();
        activeLocalExamRef.current = null;
        const resultSaved = saveActiveResult(entry);
        setStorageWarning(resultSaved ? null : STORAGE_QUOTA_WARNING);
        activeAttemptRef.current = null;
        activeResultRef.current = entry;
        setActiveAttempt(null);
        setActiveResult(entry);
        setHistorySaveWarning(null);
        setSubmitError(null);
        scrollToTopInstant();
        void persistHistoryEntry(entry);

        void (async () => {
          let serverAttemptToken = current.serverAttemptToken;
          if (
            !serverAttemptToken &&
            pendingToken &&
            pendingToken.attemptId === current.attemptId
          ) {
            serverAttemptToken = (await pendingToken.promise) ?? undefined;
          }

          const outcome = await submitLeaderboardScore({
            examId: entry.examId ?? entry.examSlug,
            examKind: entry.examKind,
            isOfficial: entry.isOfficialExam,
            examTitle: entry.exam.examTitle,
            courseSlug: entry.courseSlug ?? entry.examSlug,
            studentName: entry.studentName,
            serverAttemptToken,
            answers: current.answers,
            earnedMarks: entry.result.earnedMarks,
            totalMarks: entry.result.totalMarks,
            percentage: entry.result.percentage,
            timeTakenSeconds: entry.timeTakenSeconds,
            submittedAt: entry.submittedAt,
            isRetryAttempt: entry.isRetryAttempt,
          });
          if (activeResultRef.current?.id === entry.id) {
            setLeaderboardOutcome(outcome);
          }
        })();
        return;
      }

      // Async path: cloud server-graded exam OR local/bundled exam reloaded mid-attempt
      isSubmittingRef.current = true;
      setIsSubmittingAttempt(true);
      setSubmitError(null);

      void (async () => {
        try {
          const localFullExam = await resolveLocalFullExamForAttempt(current);

          let serverAttemptToken = current.serverAttemptToken;
          if (
            !serverAttemptToken &&
            pendingToken &&
            pendingToken.attemptId === current.attemptId
          ) {
            serverAttemptToken = (await pendingToken.promise) ?? undefined;
          }

          if (localFullExam) {
            const entry = buildHistoryEntryFromAttempt(
              current,
              localFullExam,
              submittedAt,
              reason,
            );
            clearActiveAttempt();
            activeLocalExamRef.current = null;
            const resultSaved = saveActiveResult(entry);
            setStorageWarning(resultSaved ? null : STORAGE_QUOTA_WARNING);
            activeAttemptRef.current = null;
            activeResultRef.current = entry;
            setActiveAttempt(null);
            setActiveResult(entry);
            setHistorySaveWarning(null);
            setSubmitError(null);
            setIsSubmittingAttempt(false);
            isSubmittingRef.current = false;
            scrollToTopInstant();
            void persistHistoryEntry(entry);

            const outcome = await submitLeaderboardScore({
              examId: entry.examId ?? entry.examSlug,
              examKind: entry.examKind,
              isOfficial: entry.isOfficialExam,
              examTitle: entry.exam.examTitle,
              courseSlug: entry.courseSlug ?? entry.examSlug,
              studentName: entry.studentName,
              serverAttemptToken,
              answers: current.answers,
              earnedMarks: entry.result.earnedMarks,
              totalMarks: entry.result.totalMarks,
              percentage: entry.result.percentage,
              timeTakenSeconds: entry.timeTakenSeconds,
              submittedAt: entry.submittedAt,
              isRetryAttempt: entry.isRetryAttempt,
            });
            if (activeResultRef.current?.id === entry.id) {
              setLeaderboardOutcome(outcome);
            }
            return;
          }

          // Server-graded cloud exam: ensure token exists before calling /api/attempts/submit
          if (!serverAttemptToken && isCloudApiEnabled(CLOUDFLARE_API_BASE_URL)) {
            const targetExamId = current.examId ?? current.examSlug;
            if (targetExamId) {
              serverAttemptToken =
                (await startServerAttempt({
                  examId: targetExamId,
                  examKind: current.examKind,
                  courseSlug: current.courseSlug,
                  studentName: current.studentName,
                  durationMinutes: current.overrides.durationMinutes,
                  anonymous: !current.studentName,
                })) ?? undefined;
            }
          }

          const timeTakenSeconds = computeAttemptTimeTakenSeconds(
            current,
            submittedAt,
            reason,
          );
          const outcome = await submitLeaderboardScore({
            examId: current.examId ?? current.examSlug,
            examKind: current.examKind,
            isOfficial: current.isOfficialExam,
            examTitle: current.exam.examTitle,
            courseSlug: current.courseSlug ?? current.examSlug,
            studentName: current.studentName,
            serverAttemptToken,
            answers: current.answers,
            timeTakenSeconds,
            submittedAt,
            isRetryAttempt: current.isRetryAttempt,
            anonymous: !current.studentName,
            requireServerGrading: true,
          });

          if (outcome.status === 'error' || !outcome.reviewExam) {
            setSubmitError(
              outcome.message ||
                'Could not complete server grading. Your answers are still saved — please try submitting again.',
            );
            return;
          }

          const entry = buildHistoryEntryFromAttempt(
            current,
            outcome.reviewExam,
            submittedAt,
            reason,
          );
          clearActiveAttempt();
          activeLocalExamRef.current = null;
          const resultSaved = saveActiveResult(entry);
          setStorageWarning(resultSaved ? null : STORAGE_QUOTA_WARNING);
          activeAttemptRef.current = null;
          activeResultRef.current = entry;
          setActiveAttempt(null);
          setActiveResult(entry);
          setLeaderboardOutcome(outcome);
          setHistorySaveWarning(null);
          setSubmitError(null);
          scrollToTopInstant();
          void persistHistoryEntry(entry);
        } finally {
          isSubmittingRef.current = false;
          setIsSubmittingAttempt(false);
        }
      })();
    },
    [persistHistoryEntry, resolveLocalFullExamForAttempt],
  );

  const handleManualSubmit = useCallback(() => {
    finalizeActiveAttempt(null);
  }, [finalizeActiveAttempt]);

  const handleTimerExpire = useCallback(() => {
    finalizeActiveAttempt('deadline-expired');
  }, [finalizeActiveAttempt]);

  const handleDiscardAttempt = useCallback(() => {
    clearActiveAttempt();
    activeAttemptRef.current = null;
    activeLocalExamRef.current = null;
    pendingAttemptTokenRef.current = null;
    setActiveAttempt(null);
    setPendingExpiredAttempt(null);
    setActiveResult(null);
    activeResultRef.current = null;
    setLeaderboardOutcome(null);
    setHistorySaveWarning(null);
    setStorageWarning(null);
    setSubmitError(null);
    scrollToTopInstant();
  }, []);

  const handleOpenGuideFromExam = useCallback(() => {
    clearActiveAttempt();
    activeAttemptRef.current = null;
    activeLocalExamRef.current = null;
    pendingAttemptTokenRef.current = null;
    setActiveAttempt(null);
    setStorageWarning(null);
    setSubmitError(null);
    navigateWorkspace({ tab: 'guide', guideSubject: null }, { scrollToTop: true });
  }, [navigateWorkspace]);

  const handleOpenGuideFromResult = useCallback(() => {
    clearActiveResult();
    activeResultRef.current = null;
    setActiveResult(null);
    setLeaderboardOutcome(null);
    setStagedExam(null);
    setHistorySaveWarning(null);
    setCustomExamSaveWarning(null);
    navigateWorkspace({ tab: 'guide', guideSubject: null }, { scrollToTop: true });
  }, [navigateWorkspace]);

  const handleReviewHistory = useCallback((entry: HistoryEntry) => {
    const saved = saveActiveResult(entry);
    setStorageWarning(saved ? null : STORAGE_QUOTA_WARNING);
    activeResultRef.current = entry;
    setActiveResult(entry);
    setLeaderboardOutcome(null);
    setHistorySaveWarning(null);
    if (typeof window !== 'undefined' && !resultPushedHistoryRef.current) {
      resultPushedHistoryRef.current = true;
      window.history.pushState(
        { ...workspaceStateRef.current, __caResultView: true },
        '',
        buildUrlForRoute({
          tab: workspaceStateRef.current.tab,
          guideSubject: workspaceStateRef.current.guideSubject,
        }),
      );
    }
    scrollToTopInstant();
  }, []);

  const handleDeleteHistory = useCallback(
    async (id: string) => {
      await deleteHistoryEntry(id);
      await refreshHistory();
    },
    [refreshHistory],
  );

  const handleClearHistory = useCallback(async () => {
    await clearHistory();
    await refreshHistory();
  }, [refreshHistory]);

  // User Q2 decision: Retake stages the exam in StartExamModal so student can edit name/timer
  const handleRetakeFromResult = useCallback(
    (entry: HistoryEntry) => {
      clearActiveResult();
      activeResultRef.current = null;
      setActiveResult(null);
      setLeaderboardOutcome(null);
      setHistorySaveWarning(null);
      setCustomExamSaveWarning(null);

      const isBundled = Boolean(
        entry.examSlug && BUNDLED_CA_SLUGS.has(entry.examSlug),
      );
      const matchingCustom = entry.examId
        ? customExamsRef.current.find((ce) => ce.id === entry.examId)
        : undefined;
      const isCloudExam = Boolean(
        !entry.isRetryAttempt &&
          !isBundled &&
          isCloudApiEnabled(CLOUDFLARE_API_BASE_URL) &&
          (matchingCustom?.source === 'cloud' ||
            (entry.examKind === 'custom' && !matchingCustom)),
      );

      const examToStage: Exam | AttemptExam = isCloudExam
        ? stripAnswerSecrets(entry.exam)
        : entry.exam;

      stageLoadedExam(
        examToStage,
        entry.overrides,
        Boolean(entry.isRetryAttempt),
        {
          examSlug: entry.examSlug,
          examId: entry.examId,
          examKind: entry.examKind,
          courseSlug: entry.courseSlug,
          isOfficialExam: entry.isOfficialExam,
          examSource: isCloudExam ? 'cloud' : isBundled ? 'bundled' : 'local',
        },
      );
      scrollToTopInstant();
    },
    [stageLoadedExam],
  );

  const handlePracticeWrongUnanswered = useCallback(
    (entry: HistoryEntry) => {
      const retryExam = buildRetryExam(
        entry.exam,
        entry.answers,
        entry.overrides.durationMinutes,
      );
      if (!retryExam) return;

      clearActiveResult();
      activeResultRef.current = null;
      setActiveResult(null);
      setLeaderboardOutcome(null);
      setHistorySaveWarning(null);
      setCustomExamSaveWarning(null);
      stageLoadedExam(
        retryExam,
        {
          durationMinutes: retryExam.durationMinutes,
          passPercentage: entry.overrides.passPercentage,
        },
        true,
        {
          examSource: 'local',
          retryFromHistoryId: entry.id,
        },
      );
      void refreshHistory();
      scrollToTopInstant();
    },
    [refreshHistory, stageLoadedExam],
  );

  const handleLoadNewExam = useCallback(() => {
    clearActiveResult();
    activeResultRef.current = null;
    setActiveResult(null);
    setLeaderboardOutcome(null);
    setStagedExam(null);
    setHistorySaveWarning(null);
    setCustomExamSaveWarning(null);
    navigateWorkspace({ tab: 'exams', guideSubject: null }, { scrollToTop: true });
    void refreshHistory();
  }, [navigateWorkspace, refreshHistory]);

  const handleOpenLeaderboardFromResult = useCallback(() => {
    const focusTarget = activeResult
      ? {
          courseSlug: activeResult.courseSlug ?? activeResult.examSlug ?? null,
          examId:
            activeResult.examKind === 'custom' && !activeResult.isOfficialExam
              ? activeResult.examId
              : undefined,
        }
      : null;
    clearActiveResult();
    activeResultRef.current = null;
    setActiveResult(null);
    setLeaderboardOutcome(null);
    setStagedExam(null);
    setLeaderboardFocus(focusTarget);
    setHistorySaveWarning(null);
    setCustomExamSaveWarning(null);
    navigateWorkspace(
      { tab: 'leaderboard', guideSubject: null },
      { scrollToTop: true },
    );
    void refreshHistory();
  }, [activeResult, navigateWorkspace, refreshHistory]);

  const handleRetryExpiredGrading = useCallback(async () => {
    if (!pendingExpiredAttempt) return;
    setIsFinalizingExpired(true);
    setSubmitError(null);
    const finalRes = await finalizeExpiredAttempt(pendingExpiredAttempt);
    setIsFinalizingExpired(false);
    if (finalRes.entry) {
      setPendingExpiredAttempt(null);
      activeResultRef.current = finalRes.entry;
      setActiveResult(finalRes.entry);
      setLeaderboardOutcome(finalRes.outcome ?? null);
      setHistorySaveWarning(finalRes.historySaveWarning ?? null);
      if (finalRes.storageWarning) {
        setStorageWarning(finalRes.storageWarning);
      }
      void refreshHistory();
    } else if (finalRes.error) {
      setSubmitError(finalRes.error);
    }
  }, [finalizeExpiredAttempt, pendingExpiredAttempt, refreshHistory]);

  if (isFinalizingExpired) {
    return (
      <ViewLoadingFallback label="Grading your expired attempt…" />
    );
  }

  if (pendingExpiredAttempt && submitError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f5f7] px-4 text-[#212529]">
        <div
          role="alert"
          className="w-full max-w-md space-y-4 rounded-xl border border-amber-300 bg-white p-6 shadow-sm"
        >
          <h1 className="text-base font-bold text-[#212529]">
            Time Expired — Server Grading Pending
          </h1>
          <p className="text-sm text-[#495057]">{submitError}</p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleDiscardAttempt}
              className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Discard Attempt
            </button>
            <button
              type="button"
              onClick={() => void handleRetryExpiredGrading()}
              className="icab-btn-dynamic icab-glass-blue rounded-full px-4 py-2 text-xs font-semibold text-white"
            >
              Retry Grading
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeAttempt) {
    return (
      <>
        {storageWarning && (
          <div
            role="status"
            aria-label="Storage warning"
            className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-950"
          >
            {storageWarning}
          </div>
        )}
        {submitError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-center gap-3 border-b border-rose-300 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-900"
          >
            <span>{submitError}</span>
            <button
              type="button"
              onClick={() => setSubmitError(null)}
              className="underline hover:text-rose-950"
            >
              Dismiss
            </button>
          </div>
        )}
        <Suspense fallback={<ViewLoadingFallback label="Loading exam workspace…" />}>
          <ExamView
            exam={activeAttempt.exam}
            durationMinutes={activeAttempt.overrides.durationMinutes}
            endsAt={activeAttempt.endsAt}
            answers={activeAttempt.answers}
            flaggedIds={activeAttempt.flaggedIds}
            currentQuestionIndex={activeAttempt.currentQuestionIndex ?? 0}
            isRetryAttempt={activeAttempt.isRetryAttempt}
            isSubmitting={isSubmittingAttempt}
            onChangeQuestionIndex={handleChangeQuestionIndex}
            onUpdateAnswer={handleUpdateAnswer}
            onClearAnswer={handleClearAnswer}
            onToggleFlag={handleToggleFlag}
            onSubmit={handleManualSubmit}
            onExpire={handleTimerExpire}
            onDiscard={handleDiscardAttempt}
            onOpenGuide={handleOpenGuideFromExam}
          />
        </Suspense>
      </>
    );
  }

  if (activeResult) {
    return (
      <Suspense fallback={<ViewLoadingFallback label="Loading exam results…" />}>
        <ResultView
          entry={activeResult}
          historySaveWarning={historySaveWarning ?? storageWarning}
          leaderboardOutcome={leaderboardOutcome}
          onRetakeExam={handleRetakeFromResult}
          onPracticeWrongUnanswered={handlePracticeWrongUnanswered}
          onLoadNewExam={handleLoadNewExam}
          onViewLeaderboard={handleOpenLeaderboardFromResult}
          onOpenGuide={handleOpenGuideFromResult}
        />
      </Suspense>
    );
  }

  return (
    <SetupView
      activeTab={setupViewTab}
      onChangeTab={(tab) => {
        navigateWorkspace(
          { tab, guideSubject: null },
          tab === 'guide' ? { scrollToTop: true } : undefined,
        );
      }}
      guideSubject={guideSubject}
      onSelectGuideSubject={(slug) => {
        navigateWorkspace(
          { tab: 'guide', guideSubject: slug },
          { scrollToTop: true },
        );
      }}
      onBackToGuideOverview={() => {
        navigateWorkspace(
          { tab: 'guide', guideSubject: null },
          { scrollToTop: true },
        );
      }}
      onLaunchExamsFromGuide={(requestedFilter) => {
        navigateWorkspace(
          { tab: 'exams', guideSubject: null },
          {
            ...(requestedFilter !== undefined
              ? { subjectFilter: requestedFilter }
              : {}),
            scrollToTop: true,
          },
        );
      }}
      subjectFilter={subjectFilter}
      onChangeSubjectFilter={setSubjectFilter}
      leaderboardFocus={leaderboardFocus}
      onChangeLeaderboardFocus={setLeaderboardFocus}
      stagedExam={stagedExam}
      onStageExam={handleStageExam}
      onStartExam={startFreshAttempt}
      customExams={customExams}
      officialExamOverrides={officialExamOverrides}
      customExamsLoading={customExamsLoading}
      customExamSaveWarning={customExamSaveWarning}
      onImportCustomExam={handleImportCustomExam}
      onSelectCustomExam={handleSelectCustomExam}
      onDeleteCustomExam={handleDeleteCustomExam}
      onSelectCAExam={handleSelectCAExam}
      historyEntries={historyEntries}
      historyAvailable={historyAvailable}
      historyLoading={historyLoading}
      historyError={historyError}
      onReviewHistory={handleReviewHistory}
      onDeleteHistory={handleDeleteHistory}
      onClearHistory={handleClearHistory}
    />
  );
}

export default App;
