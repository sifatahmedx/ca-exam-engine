import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CLOUDFLARE_API_BASE_URL } from './config/api';
import { isOfficialLeaderboardCourse } from './config/leaderboard';
import { loadCAExam } from './data/caExams';
import { stripAnswerSecrets } from './domain/parser';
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
  saveActiveResult,
} from './storage/activeAttempt';
import {
  deleteCustomExam,
  listCustomExams,
  loadCachedOfficialExamOverrides,
  saveCustomExam,
  type OfficialExamOverride,
} from './storage/customExamsDb';
import {
  clearHistory,
  deleteHistoryEntry,
  listHistory,
  saveHistoryEntry,
} from './storage/historyDb';
import {
  loadSavedStudentName,
  normalizeStudentName,
  startServerAttempt,
  submitLeaderboardScore,
} from './storage/leaderboard';
import type { GuideSubjectSlug } from './data/guideData';
import {
  buildUrlForRoute,
  initWorkspaceHistory,
  navigateWorkspaceHistory,
  parseRouteFromLocation,
  readWorkspaceHistoryState,
  type WorkspaceHistoryState,
  type WorkspaceRoute,
} from './utils/workspaceHistory';
import { ExamView } from './views/ExamView';
import { ResultView } from './views/ResultView';
import { SetupView, type HomeTab, type StagedExamState } from './views/SetupView';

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

function buildHistoryEntryFromAttempt(
  attempt: ActiveAttempt,
  submittedAt: number,
  reason: AutoSubmittedReason | null,
): HistoryEntry {
  const timeTakenSeconds =
    reason !== null
      ? Math.max(0, Math.round(attempt.overrides.durationMinutes * 60))
      : getTimeTakenSeconds(
          attempt.startedAt,
          submittedAt,
          attempt.overrides.durationMinutes,
        );

  const result = scoreAttempt(
    attempt.exam,
    attempt.answers,
    attempt.overrides.passPercentage,
  );

  const entry: HistoryEntry = {
    id: attempt.attemptId,
    exam: attempt.exam,
    ...(attempt.examSlug ? { examSlug: attempt.examSlug } : {}),
    ...(attempt.examId ? { examId: attempt.examId } : {}),
    ...(attempt.examKind ? { examKind: attempt.examKind } : {}),
    ...(attempt.courseSlug !== undefined ? { courseSlug: attempt.courseSlug } : {}),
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
  expiredEntryToPersist: HistoryEntry | null;
}

function computeInitialBootState(): InitialBootState {
  const savedAttempt = loadActiveAttempt();
  if (savedAttempt) {
    const now = Date.now();
    if (isExpired(savedAttempt.endsAt, now)) {
      const entry = buildHistoryEntryFromAttempt(
        savedAttempt,
        now,
        'expired-on-reload',
      );
      return {
        activeAttempt: null,
        activeResult: entry,
        expiredEntryToPersist: entry,
      };
    }

    return {
      activeAttempt: savedAttempt,
      activeResult: null,
      expiredEntryToPersist: null,
    };
  }

  const savedResult = loadActiveResult();
  if (savedResult) {
    return {
      activeAttempt: null,
      activeResult: savedResult,
      expiredEntryToPersist: null,
    };
  }

  return {
    activeAttempt: null,
    activeResult: null,
    expiredEntryToPersist: null,
  };
}

function resolveOverrides(exam: Exam, overrides?: Partial<ExamOverrides>): ExamOverrides {
  const passPercentage = overrides?.passPercentage ?? exam.passPercentage;
  return {
    durationMinutes: clampExamDurationMinutes(
      overrides?.durationMinutes ?? exam.durationMinutes,
    ),
    ...(passPercentage !== undefined ? { passPercentage } : {}),
  };
}

export function App() {
  const [bootState] = useState<InitialBootState>(() => computeInitialBootState());
  const [activeAttempt, setActiveAttempt] = useState<ActiveAttempt | null>(
    bootState.activeAttempt,
  );
  const [activeResult, setActiveResult] = useState<HistoryEntry | null>(
    bootState.activeResult,
  );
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
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const workspaceStateRef = useRef<WorkspaceHistoryState>(
    initWorkspaceHistory(initialRoute),
  );
  const pendingReverseToExamsRef = useRef<boolean>(false);
  const pendingReverseFilterRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const normalized = readWorkspaceHistoryState(
      window.history.state,
      window.location.search,
    );
    workspaceStateRef.current = normalized;
    setSetupViewTab(normalized.tab);
    setGuideSubject(normalized.guideSubject);
    window.history.replaceState(
      normalized,
      '',
      buildUrlForRoute({
        tab: normalized.tab,
        guideSubject: normalized.guideSubject,
      }),
    );

    const handlePopState = (event: PopStateEvent) => {
      const state = readWorkspaceHistoryState(
        event.state,
        window.location.search,
      );
      const wantsExams = pendingReverseToExamsRef.current;
      const requestedFilter = pendingReverseFilterRef.current;
      pendingReverseToExamsRef.current = false;
      pendingReverseFilterRef.current = null;

      if (wantsExams && state.tab !== 'exams') {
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

      if (requestedFilter !== null) {
        setSubjectFilter(requestedFilter);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);
  const [leaderboardFocus, setLeaderboardFocus] = useState<{
    courseSlug?: string | null;
    examId?: string;
  } | null>(null);
  const [leaderboardOutcome, setLeaderboardOutcome] =
    useState<LeaderboardSubmitOutcome | null>(null);

  const [customExams, setCustomExams] = useState<SavedCustomExam[]>([]);
  const [officialExamOverrides, setOfficialExamOverrides] = useState<
    Record<string, OfficialExamOverride>
  >(() => (CLOUDFLARE_API_BASE_URL ? loadCachedOfficialExamOverrides() : {}));
  const [customExamsLoading, setCustomExamsLoading] = useState(true);
  const [customExamSaveWarning, setCustomExamSaveWarning] = useState<string | null>(
    null,
  );

  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [historyAvailable, setHistoryAvailable] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | undefined>(undefined);
  const [historySaveWarning, setHistorySaveWarning] = useState<string | null>(null);

  const activeAttemptRef = useRef<ActiveAttempt | null>(activeAttempt);
  activeAttemptRef.current = activeAttempt;

  const pendingAttemptTokenRef = useRef<{
    attemptId: string;
    promise: Promise<string | null>;
  } | null>(null);

  const persistedBootEntryIdRef = useRef<string | null>(null);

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
      const { nextState, method, delta } = navigateWorkspaceHistory(
        current,
        normalizedTarget,
      );

      if (method === 'noop') {
        if (options?.subjectFilter !== undefined) {
          setSubjectFilter(options.subjectFilter);
        }
        if (options?.scrollToTop) {
          scrollToTopInstant();
        }
        return;
      }

      if (method === 'go' && delta !== undefined) {
        if (normalizedTarget.tab === 'exams') {
          pendingReverseToExamsRef.current = true;
          pendingReverseFilterRef.current = options?.subjectFilter ?? null;
        } else {
          pendingReverseToExamsRef.current = false;
          pendingReverseFilterRef.current = null;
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
        window.history.go(delta);
        return;
      }

      pendingReverseToExamsRef.current = false;
      pendingReverseFilterRef.current = null;
      const url = buildUrlForRoute({
        tab: nextState.tab,
        guideSubject: nextState.guideSubject,
      });
      if (method === 'push') {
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
    const res = await listCustomExams();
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

  // Initial History + Custom Exams load + persist auto-submitted Attempt if expired while away
  useEffect(() => {
    let cancelled = false;

    async function syncOnMount() {
      const expiredEntry = bootState.expiredEntryToPersist;
      if (expiredEntry && persistedBootEntryIdRef.current !== expiredEntry.id) {
        persistedBootEntryIdRef.current = expiredEntry.id;
        saveActiveResult(expiredEntry);
        clearActiveAttempt();
        const saveRes = await saveHistoryEntry(expiredEntry);
        if (!cancelled && !saveRes.ok) {
          setHistoryAvailable(saveRes.available);
          setHistorySaveWarning(
            'Could not save this Attempt to local History (IndexedDB unavailable). You can still review your full result here.',
          );
        }
      }

      const [historyRes, customRes] = await Promise.all([
        listHistory(),
        listCustomExams(),
      ]);

      if (!cancelled) {
        setHistoryEntries(historyRes.entries);
        setHistoryAvailable(historyRes.available);
        setHistoryError(historyRes.error);
        setHistoryLoading(false);

        setCustomExams(customRes.exams);
        setOfficialExamOverrides(customRes.officialOverrides ?? {});
        setCustomExamsLoading(false);
      }
    }

    void syncOnMount();
    return () => {
      cancelled = true;
    };
  }, [bootState.expiredEntryToPersist]);

  // Strict Answer Isolation: strip answer keys, tolerances & explanations before passing to ExamView
  const isolatedAttemptExam = useMemo(
    () => (activeAttempt ? stripAnswerSecrets(activeAttempt.exam) : null),
    [activeAttempt?.exam],
  );

  const stageLoadedExam = useCallback(
    (
      exam: Exam,
      overrides?: Partial<ExamOverrides>,
      isRetry = false,
      meta?: {
        examSlug?: string;
        examId?: string;
        examKind?: 'official' | 'custom';
        courseSlug?: string | null;
        isOfficialExam?: boolean;
      },
    ) => {
      setStagedExam({
        exam,
        ...(meta?.examSlug ? { examSlug: meta.examSlug } : {}),
        ...(meta?.examId ? { examId: meta.examId } : {}),
        ...(meta?.examKind ? { examKind: meta.examKind } : {}),
        ...(meta?.courseSlug !== undefined ? { courseSlug: meta.courseSlug } : {}),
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
    }
    setStagedExam(staged);
  }, []);

  const handleSelectCAExam = useCallback(
    async (slug: string): Promise<ValidationIssue[]> => {
      setCustomExamSaveWarning(null);
      const result = await loadCAExam(slug);
      if (result.ok) {
        const override = officialExamOverrides[slug];
        const examWithOverrides: Exam = override
          ? {
              ...result.exam,
              ...(override.title.trim() ? { examTitle: override.title.trim() } : {}),
              ...(override.durationMinutes !== undefined &&
              override.durationMinutes > 0
                ? {
                    durationMinutes: clampExamDurationMinutes(
                      override.durationMinutes,
                    ),
                  }
                : {}),
            }
          : result.exam;
        stageLoadedExam(examWithOverrides, undefined, false, {
          examSlug: slug,
          examId: slug,
          examKind: 'official',
          courseSlug: slug,
          isOfficialExam: true,
        });
        return [];
      }
      return result.issues;
    },
    [officialExamOverrides, stageLoadedExam],
  );

  const handleImportCustomExam = useCallback(
    async (exam: Exam, addedBy: string) => {
      const normalizedAuthor = normalizeStudentName(addedBy) || 'Anonymous';
      const entry: SavedCustomExam = {
        id: createUniqueId('custom-exam'),
        exam,
        addedAt: Date.now(),
        addedBy: normalizedAuthor,
        source: CLOUDFLARE_API_BASE_URL ? 'cloud' : 'local',
      };
      const saveRes = await saveCustomExam(entry);
      const persistedEntry = saveRes.savedEntry ?? entry;
      if (saveRes.ok) {
        setCustomExamSaveWarning(null);
        await refreshCustomExams();
      } else {
        setCustomExamSaveWarning(
          'Could not save this Custom Exam permanently (Cloudflare D1 and local storage unavailable). You can still start this one-off Attempt now.',
        );
      }
      stageLoadedExam(persistedEntry.exam, undefined, false, {
        examId: persistedEntry.id,
        examKind: 'custom',
        courseSlug: persistedEntry.courseSlug ?? null,
        isOfficialExam: Boolean(persistedEntry.isOfficial),
      });
    },
    [refreshCustomExams, stageLoadedExam],
  );

  const handleSelectCustomExam = useCallback(
    (entry: SavedCustomExam) => {
      setCustomExamSaveWarning(null);
      stageLoadedExam(entry.exam, undefined, false, {
        examId: entry.id,
        examKind: 'custom',
        courseSlug: entry.courseSlug ?? null,
        isOfficialExam: Boolean(entry.isOfficial),
      });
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
      exam: Exam,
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
      const studentName = meta?.studentName ?? (loadSavedStudentName() || undefined);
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

      const attempt: ActiveAttempt = {
        attemptId: createUniqueId('attempt'),
        exam,
        ...(meta?.examSlug ? { examSlug: meta.examSlug } : {}),
        ...(effectiveExamId ? { examId: effectiveExamId } : {}),
        ...(effectiveExamKind ? { examKind: effectiveExamKind } : {}),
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
      };

      clearActiveResult();
      saveActiveAttempt(attempt);
      activeAttemptRef.current = attempt;
      setActiveResult(null);
      setLeaderboardOutcome(null);
      setHistorySaveWarning(null);
      setCustomExamSaveWarning(null);
      setStagedExam(null);
      setActiveAttempt(attempt);
      scrollToTopInstant();

      if (!isRetryAttempt && effectiveExamId && studentName) {
        const targetAttemptId = attempt.attemptId;
        const tokenPromise = startServerAttempt({
          examId: effectiveExamId,
          courseSlug: effectiveCourseSlug,
          studentName,
          durationMinutes: normalizedOverrides.durationMinutes,
        }).then((token) => {
          if (token) {
            const latest = activeAttemptRef.current;
            if (latest && latest.attemptId === targetAttemptId) {
              const withToken: ActiveAttempt = {
                ...latest,
                serverAttemptToken: token,
              };
              saveActiveAttempt(withToken);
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
      } else {
        pendingAttemptTokenRef.current = null;
      }
    },
    [],
  );

  const updateActiveAttempt = useCallback(
    (updater: (current: ActiveAttempt) => ActiveAttempt) => {
      const current = activeAttemptRef.current;
      if (!current) return;
      const next = updater(current);
      saveActiveAttempt(next);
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
        if (!(questionId in current.answers)) return current;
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
      if (!current) return;

      const entry = buildHistoryEntryFromAttempt(current, Date.now(), reason);
      clearActiveAttempt();
      saveActiveResult(entry);
      activeAttemptRef.current = null;
      setActiveAttempt(null);
      setActiveResult(entry);
      setHistorySaveWarning(null);
      scrollToTopInstant();
      void persistHistoryEntry(entry);

      const pendingToken = pendingAttemptTokenRef.current;
      pendingAttemptTokenRef.current = null;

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
        setLeaderboardOutcome(outcome);
      })();
    },
    [persistHistoryEntry],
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
    setActiveAttempt(null);
    setActiveResult(null);
    setLeaderboardOutcome(null);
    setHistorySaveWarning(null);
    scrollToTopInstant();
    void refreshHistory();
    void refreshCustomExams();
  }, [refreshCustomExams, refreshHistory]);

  const handleReviewHistory = useCallback((entry: HistoryEntry) => {
    saveActiveResult(entry);
    setActiveResult(entry);
    setLeaderboardOutcome(null);
    setHistorySaveWarning(null);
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

  const handleRetakeFromResult = useCallback(
    (entry: HistoryEntry) => {
      startFreshAttempt(entry.exam, entry.overrides, entry.isRetryAttempt, {
        examSlug: entry.examSlug,
        examId: entry.examId,
        examKind: entry.examKind,
        courseSlug: entry.courseSlug,
        isOfficialExam: entry.isOfficialExam,
        studentName: entry.studentName,
      });
    },
    [startFreshAttempt],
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
      setActiveResult(null);
      setLeaderboardOutcome(null);
      setHistorySaveWarning(null);
      setCustomExamSaveWarning(null);
      setStagedExam({
        exam: retryExam,
        overrides: resolveOverrides(retryExam, {
          durationMinutes: retryExam.durationMinutes,
          passPercentage: entry.overrides.passPercentage,
        }),
        isRetryAttempt: true,
      });
      void refreshHistory();
      scrollToTopInstant();
    },
    [refreshHistory],
  );

  const handleLoadNewExam = useCallback(() => {
    clearActiveResult();
    setActiveResult(null);
    setLeaderboardOutcome(null);
    setStagedExam(null);
    setHistorySaveWarning(null);
    setCustomExamSaveWarning(null);
    navigateWorkspace({ tab: 'exams', guideSubject: null }, { scrollToTop: true });
    void refreshHistory();
    void refreshCustomExams();
  }, [navigateWorkspace, refreshCustomExams, refreshHistory]);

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
    void refreshCustomExams();
  }, [activeResult, navigateWorkspace, refreshCustomExams, refreshHistory]);

  if (activeAttempt && isolatedAttemptExam) {
    return (
      <ExamView
        exam={isolatedAttemptExam}
        durationMinutes={activeAttempt.overrides.durationMinutes}
        endsAt={activeAttempt.endsAt}
        answers={activeAttempt.answers}
        flaggedIds={activeAttempt.flaggedIds}
        currentQuestionIndex={activeAttempt.currentQuestionIndex ?? 0}
        isRetryAttempt={activeAttempt.isRetryAttempt}
        onChangeQuestionIndex={handleChangeQuestionIndex}
        onUpdateAnswer={handleUpdateAnswer}
        onClearAnswer={handleClearAnswer}
        onToggleFlag={handleToggleFlag}
        onSubmit={handleManualSubmit}
        onExpire={handleTimerExpire}
        onDiscard={handleDiscardAttempt}
      />
    );
  }

  if (activeResult) {
    return (
      <ResultView
        entry={activeResult}
        historySaveWarning={historySaveWarning}
        leaderboardOutcome={leaderboardOutcome}
        onRetakeExam={handleRetakeFromResult}
        onPracticeWrongUnanswered={handlePracticeWrongUnanswered}
        onLoadNewExam={handleLoadNewExam}
        onViewLeaderboard={handleOpenLeaderboardFromResult}
      />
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
