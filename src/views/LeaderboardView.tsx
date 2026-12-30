import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Clock,
  Cloud,
  HardDrive,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import {
  LEADERBOARD_API_URL,
  LEADERBOARD_MIN_PERCENTAGE,
  OFFICIAL_LEADERBOARD_COURSES,
  inferCourseSlugFromSubject,
  type OfficialLeaderboardCourse,
} from '../config/leaderboard';
import { getCAExams } from '../data/caExams';
import { formatHMMSS, formatMMSS } from '../domain/timer';
import type {
  ExamLeaderboardData,
  LeaderboardData,
  LeaderboardEntry,
  LeaderboardExamDefinition,
  SavedCustomExam,
  ValidationIssue,
} from '../domain/types';
import { getSavedCustomExamSummary } from '../storage/customExamsDb';
import {
  STUDENT_NAME_STORAGE_KEY,
  createEmptyLeaderboardData,
  fetchLeaderboard,
  getCachedLeaderboardSnapshot,
  getDefaultLeaderboardExamDefinitions,
  loadSavedStudentName,
  toStudentKey,
} from '../storage/leaderboard';
import { formatPercentage, formatScore } from '../utils/format';
import { getSubjectBadgeClass } from '../utils/subjects';
import { compareExamTitles } from '../utils/examOrder';

export interface LeaderboardFocus {
  courseSlug?: string | null;
  examId?: string;
}

export interface LeaderboardViewProps {
  customExams?: SavedCustomExam[];
  initialFocus?: LeaderboardFocus | null;
  onBackToExams: () => void;
  onSelectCourseExam: (
    slug: string,
  ) => Promise<ValidationIssue[] | void> | void;
  onSelectCustomExam?: (
    entry: SavedCustomExam,
  ) => Promise<ValidationIssue[] | void> | void;
  onBrowseCourseExams?: (subject: string) => void;
}

function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  return safe >= 3600 ? formatHMMSS(safe) : formatMMSS(safe);
}

function getRankBadgeClass(rank: number): string {
  switch (rank) {
    case 1:
      return 'border-amber-300 bg-gradient-to-b from-amber-100 to-amber-200 text-amber-950 shadow-2xs';
    case 2:
      return 'border-slate-300 bg-gradient-to-b from-slate-100 to-slate-200 text-slate-900 shadow-2xs';
    case 3:
      return 'border-orange-300 bg-gradient-to-b from-orange-100 to-orange-200 text-orange-950 shadow-2xs';
    default:
      return 'border-white/80 bg-white/75 text-slate-700';
  }
}

function formatExamPillLabel(
  exam: LeaderboardExamDefinition,
  courseName: string,
): string {
  if (exam.examKind === 'official' && exam.title === courseName) {
    return 'Sample Paper';
  }
  const trimmed = exam.title.trim();
  if (trimmed.length <= 42) return trimmed || exam.title;
  return `${trimmed.slice(0, 40).trimEnd()}…`;
}

const AUTO_REFRESH_INTERVAL_MS = 15_000;

function formatSyncTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function LeaderboardView({
  customExams = [],
  initialFocus,
  onBackToExams,
  onSelectCourseExam,
  onSelectCustomExam,
  onBrowseCourseExams,
}: LeaderboardViewProps) {
  const [initialSnapshot] = useState(() => getCachedLeaderboardSnapshot());
  const [courses, setCourses] = useState<readonly OfficialLeaderboardCourse[]>(() =>
    initialSnapshot?.courseDefinitions && initialSnapshot.courseDefinitions.length > 0
      ? initialSnapshot.courseDefinitions
      : OFFICIAL_LEADERBOARD_COURSES,
  );
  const [examDefinitions, setExamDefinitions] = useState<LeaderboardExamDefinition[]>(
    () =>
      initialSnapshot?.examDefinitions && initialSnapshot.examDefinitions.length > 0
        ? initialSnapshot.examDefinitions
        : getDefaultLeaderboardExamDefinitions(),
  );
  const [data, setData] = useState<LeaderboardData>(() =>
    initialSnapshot ? initialSnapshot.data : createEmptyLeaderboardData(),
  );
  const [examBoards, setExamBoards] = useState<ExamLeaderboardData>(() =>
    initialSnapshot?.exams ? initialSnapshot.exams : {},
  );
  const [mode, setMode] = useState<'online' | 'local'>(() =>
    initialSnapshot
      ? initialSnapshot.mode
      : LEADERBOARD_API_URL
        ? 'online'
        : 'local',
  );
  const [loading, setLoading] = useState(() => initialSnapshot === null);
  const [syncError, setSyncError] = useState<string | undefined>(undefined);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>(() =>
    initialFocus?.courseSlug &&
    OFFICIAL_LEADERBOARD_COURSES.some((c) => c.slug === initialFocus.courseSlug)
      ? initialFocus.courseSlug
      : 'all',
  );
  const [selectedExamByCourse, setSelectedExamByCourse] = useState<
    Record<string, string>
  >(() =>
    initialFocus?.courseSlug && initialFocus?.examId
      ? { [initialFocus.courseSlug]: initialFocus.examId }
      : {},
  );

  useEffect(() => {
    if (!initialFocus) return;
    if (
      initialFocus.courseSlug &&
      courses.some((c) => c.slug === initialFocus.courseSlug)
    ) {
      setSelectedSlug(initialFocus.courseSlug);
      if (initialFocus.examId) {
        const targetCourseSlug = initialFocus.courseSlug;
        const targetExamId = initialFocus.examId;
        setSelectedExamByCourse((prev) => ({
          ...prev,
          [targetCourseSlug]: targetExamId,
        }));
      }
    } else if (initialFocus.examId) {
      setSelectedSlug('all');
    }
  }, [initialFocus, courses]);

  const [savedName, setSavedName] = useState<string>(() => loadSavedStudentName());
  const savedStudentKey = savedName ? toStudentKey(savedName) : '';

  const mountedRef = useRef(true);
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastVisibilitySyncRef = useRef<number>(0);

  const bundledCASlugs = useMemo(
    () => new Set(getCAExams().map((item) => item.slug)),
    [],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const syncSavedName = () => {
      const latest = loadSavedStudentName();
      setSavedName((prev) => (prev === latest ? prev : latest));
    };
    syncSavedName();
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === STUDENT_NAME_STORAGE_KEY) {
        syncSavedName();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', syncSavedName);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', syncSavedName);
    };
  }, [customExams, initialFocus]);

  const refresh = useCallback(
    async (options?: { silent?: boolean; forceRefresh?: boolean }) => {
      if (inFlightRefreshRef.current) {
        return inFlightRefreshRef.current;
      }

      const silent = options?.silent ?? false;
      const forceRefresh = options?.forceRefresh ?? false;
      if (!silent) {
        setLoading(true);
      }
      const latestName = loadSavedStudentName();
      setSavedName((prev) => (prev === latestName ? prev : latestName));

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const task = (async () => {
        try {
          const res = await fetchLeaderboard(undefined, {
            signal: controller.signal,
            forceRefresh,
          });
          if (!mountedRef.current || controller.signal.aborted || res.aborted) {
            return;
          }
          if (res.courseDefinitions && res.courseDefinitions.length > 0) {
            setCourses(res.courseDefinitions);
          }
          if (res.examDefinitions && res.examDefinitions.length > 0) {
            setExamDefinitions(res.examDefinitions);
          }
          setData(res.data);
          if (res.exams) {
            setExamBoards(res.exams);
          }
          setMode(res.mode);
          setSyncError(res.error);
          if (res.mode === 'online' && !res.error) {
            setLastSyncedAt(Date.now());
          }
        } finally {
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
          inFlightRefreshRef.current = null;
          if (!silent && mountedRef.current) {
            setLoading(false);
          }
        }
      })();

      inFlightRefreshRef.current = task;
      return task;
    },
    [],
  );

  useEffect(() => {
    void refresh({ silent: initialSnapshot !== null });
  }, [refresh, initialSnapshot]);

  useEffect(() => {
    if (!LEADERBOARD_API_URL) return;

    let debounceTimer: number | null = null;
    const VISIBILITY_DEDUPE_WINDOW_MS = 1_500;
    const VISIBILITY_DEBOUNCE_MS = 100;

    const scheduleVisibleSync = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastVisibilitySyncRef.current < VISIBILITY_DEDUPE_WINDOW_MS) {
        return;
      }
      if (debounceTimer !== null) return;
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        if (document.visibilityState !== 'visible') return;
        lastVisibilitySyncRef.current = Date.now();
        void refresh({ silent: true, forceRefresh: true });
      }, VISIBILITY_DEBOUNCE_MS);
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastVisibilitySyncRef.current = Date.now();
        void refresh({ silent: true, forceRefresh: true });
      }
    }, AUTO_REFRESH_INTERVAL_MS);

    window.addEventListener('focus', scheduleVisibleSync);
    document.addEventListener('visibilitychange', scheduleVisibleSync);

    return () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      window.clearInterval(intervalId);
      window.removeEventListener('focus', scheduleVisibleSync);
      document.removeEventListener('visibilitychange', scheduleVisibleSync);
    };
  }, [refresh]);

  const customExamById = useMemo(
    () => new Map(customExams.map((ce) => [ce.id, ce])),
    [customExams],
  );

  const mergedExamDefinitions = useMemo(() => {
    const seen = new Set(examDefinitions.map((d) => d.examId));
    const merged = [...examDefinitions];
    for (const ce of customExams) {
      if (seen.has(ce.id)) continue;
      seen.add(ce.id);
      const summary = getSavedCustomExamSummary(ce);
      const primarySubject = summary.subject || 'General';
      const courseSlug =
        ce.courseSlug !== undefined
          ? ce.courseSlug
          : inferCourseSlugFromSubject(primarySubject);
      merged.push({
        examId: ce.id,
        courseSlug,
        title: summary.examTitle,
        subject: primarySubject,
        totalMarks: summary.totalMarks > 0 ? summary.totalMarks : 100,
        examKind: 'custom',
        isOfficial: Boolean(ce.isOfficial),
        ...(ce.addedBy ? { addedBy: ce.addedBy } : {}),
      });
    }
    return merged;
  }, [examDefinitions, customExams]);

  const examsByCourse = useMemo(() => {
    const map = new Map<string, LeaderboardExamDefinition[]>();
    for (const course of courses) {
      map.set(course.slug, []);
    }
    for (const examDef of mergedExamDefinitions) {
      if (!examDef.courseSlug) continue;
      const list = map.get(examDef.courseSlug);
      if (list) {
        list.push(examDef);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        const cmp = compareExamTitles(a.title, b.title);
        if (cmp !== 0) return cmp;
        return a.examId.localeCompare(b.examId);
      });
    }
    return map;
  }, [courses, mergedExamDefinitions]);

  const standaloneCustomExams = useMemo(
    () =>
      mergedExamDefinitions.filter(
        (def) => def.examKind === 'custom' && !def.courseSlug,
      ),
    [mergedExamDefinitions],
  );

  const visibleCourses = useMemo(() => {
    if (selectedSlug === 'all') return courses;
    return courses.filter((c) => c.slug === selectedSlug);
  }, [courses, selectedSlug]);

  const totalRankedStudents = useMemo(
    () =>
      courses.reduce(
        (sum, c) => sum + (data[c.slug]?.length ?? 0),
        0,
      ),
    [courses, data],
  );

  function renderEntriesList(
    courseLabel: string,
    entries: LeaderboardEntry[],
    options: { isCourseOverall: boolean; multiExamCourse: boolean },
  ) {
    return (
      <ol aria-label={`${courseLabel} rankings`} className="space-y-2">
        {entries.map((entry, rowIdx) => {
          const rank = rowIdx + 1;
          const isSelf =
            savedStudentKey !== '' && entry.studentKey === savedStudentKey;
          const showMultiExamPills =
            options.isCourseOverall &&
            (options.multiExamCourse ||
              (entry.totalOfficialExams !== undefined &&
                entry.totalOfficialExams > 1));

          return (
            <li
              key={`${entry.examId ?? entry.courseSlug}-${entry.studentKey}`}
              className={`icab-glass-course-row flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 transition-colors ${
                isSelf ? 'ring-2 ring-[#00629E]/35 bg-white/80' : ''
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold tabular-nums ${getRankBadgeClass(
                    rank,
                  )}`}
                >
                  {rank}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {entry.studentName}
                    </span>
                    {isSelf && (
                      <span className="rounded-full bg-[#00629E]/12 px-2 py-0.2 text-[10px] font-semibold text-[#004F81]">
                        You
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {formatDurationCompact(entry.timeTakenSeconds)}
                </span>

                {options.isCourseOverall ? (
                  <>
                    <span className="rounded-full border border-[#00629E]/20 bg-[#00629E]/10 px-2.5 py-0.5 font-bold text-[#004F81]">
                      {formatScore(entry.earnedMarks)} / {formatScore(entry.totalMarks)}
                    </span>
                    {showMultiExamPills ? (
                      <>
                        <span className="rounded-full border border-slate-200/90 bg-white/80 px-2 py-0.5 font-medium text-slate-700">
                          {entry.examsCompleted ?? 1}/
                          {entry.totalOfficialExams ?? 1} exams
                        </span>
                        <span className="text-slate-600">
                          {formatPercentage(
                            entry.averagePercentage ?? entry.percentage,
                          )}{' '}
                          avg
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-600">
                        {formatPercentage(
                          entry.averagePercentage ?? entry.percentage,
                        )}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="text-slate-600">
                      {formatScore(entry.earnedMarks)} / {formatScore(entry.totalMarks)}
                    </span>
                    <span className="rounded-full border border-[#00629E]/20 bg-[#00629E]/10 px-2.5 py-0.5 font-bold text-[#004F81]">
                      {formatPercentage(entry.percentage)}
                    </span>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <section aria-label="Course Leaderboards" className="space-y-5">
      {/* Top Frosted-Glass Hero & Filter Strip */}
      <div className="icab-glass-course-board overflow-hidden rounded-2xl">
        <div className="icab-blue-ribbon relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <span className="icab-glass-dark inline-flex h-8 w-8 items-center justify-center rounded-full">
              <Trophy className="h-4 w-4 text-amber-200" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                Course Leaderboards
              </h2>
              <p className="text-xs text-white/85">
                {courses.length} ICAB courses · Live at {LEADERBOARD_MIN_PERCENTAGE}%+
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className="icab-glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-white"
              title={
                mode === 'online'
                  ? 'Live shared rankings across all students · Auto-refreshes every 15s'
                  : 'Showing locally cached scores on this device'
              }
            >
              {mode === 'online' ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
                  Live Rankings
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5 text-sky-100" aria-hidden="true" />
                  Local Cache
                </>
              )}
            </span>

            <button
              type="button"
              onClick={() => void refresh({ forceRefresh: true })}
              disabled={loading}
              className="icab-btn-dynamic icab-glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={onBackToExams}
              className="icab-btn-dynamic icab-glass-header-cta inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Exams
            </button>
          </div>
        </div>

        <div className="relative z-10 space-y-3 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
            <span>
              Best qualifying scores ({LEADERBOARD_MIN_PERCENTAGE}%+) summed per course.
              Pick any exam to view its ranking.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {mode === 'online' && lastSyncedAt !== null && (
                <span className="rounded-full border border-emerald-200/90 bg-emerald-50/75 px-2.5 py-0.5 text-[11px] font-medium text-emerald-900 tabular-nums">
                  Auto-syncs · Updated {formatSyncTime(lastSyncedAt)}
                </span>
              )}
              <span className="rounded-full border border-white/80 bg-white/65 px-2.5 py-0.5 font-semibold text-[#004F81] tabular-nums">
                {totalRankedStudents}{' '}
                {totalRankedStudents === 1 ? 'ranked entry' : 'ranked entries'} across{' '}
                {courses.length} courses
              </span>
            </div>
          </div>

          {syncError && (
            <div
              role="status"
              className="rounded-xl border border-amber-200/90 bg-amber-50/85 px-3.5 py-2 text-xs text-amber-900"
            >
              {syncError}
            </div>
          )}

          {/* Frosted Course Focus Pills */}
          <div
            role="group"
            aria-label="Filter Leaderboard by Course"
            className="flex flex-wrap gap-1.5 pt-0.5"
          >
            <button
              type="button"
              aria-pressed={selectedSlug === 'all'}
              onClick={() => setSelectedSlug('all')}
              className={`icab-btn-dynamic inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                selectedSlug === 'all'
                  ? 'icab-glass-red font-semibold text-white'
                  : 'icab-glass-light text-slate-700'
              }`}
            >
              <span>All {courses.length} Courses</span>
              <span
                className={`rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${
                  selectedSlug === 'all'
                    ? 'bg-black/20 text-white'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {courses.length}
              </span>
            </button>

            {courses.map((course) => {
              const count = data[course.slug]?.length ?? 0;
              const active = selectedSlug === course.slug;
              return (
                <button
                  key={course.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedSlug(course.slug)}
                  className={`icab-btn-dynamic inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'icab-glass-red font-semibold text-white'
                      : 'icab-glass-light text-slate-700'
                  }`}
                >
                  <span>{course.shortLabel}</span>
                  <span
                    className={`rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${
                      active
                        ? 'bg-black/20 text-white'
                        : 'bg-slate-200/80 text-slate-700'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 7 Separate Frosted-Glass Course Leaderboards */}
      <div
        className={`grid grid-cols-1 gap-5 ${
          visibleCourses.length > 1 ? 'lg:grid-cols-2' : ''
        }`}
      >
        {visibleCourses.map((course, idx) => {
          const courseExams = examsByCourse.get(course.slug) ?? [];
          const officialExams = courseExams.filter((e) => e.isOfficial);
          const customCourseExams = courseExams.filter((e) => !e.isOfficial);
          const orderedTabs = [...officialExams, ...customCourseExams];

          const requestedExamId = selectedExamByCourse[course.slug];
          const selectedExam =
            requestedExamId && requestedExamId !== 'overall'
              ? orderedTabs.find((e) => e.examId === requestedExamId)
              : undefined;
          const isCourseOverall = !selectedExam;

          const entries: LeaderboardEntry[] = selectedExam
            ? (examBoards[selectedExam.examId] ??
              (selectedExam.examKind === 'official' && officialExams.length === 1
                ? (data[course.slug] ?? [])
                : []))
            : (data[course.slug] ?? []);

          const activeTotalMarks = selectedExam
            ? selectedExam.totalMarks
            : course.totalMarks;

          async function launchExamDefinition(examDef: LeaderboardExamDefinition) {
            if (examDef.examKind === 'custom') {
              const customMatch = customExamById.get(examDef.examId);
              if (customMatch && onSelectCustomExam) {
                await onSelectCustomExam(customMatch);
                return;
              }
              if (onBrowseCourseExams) {
                onBrowseCourseExams(course.subject);
              }
              return;
            }

            if (bundledCASlugs.has(examDef.examId)) {
              await onSelectCourseExam(examDef.examId);
              return;
            }

            const customMatch = customExamById.get(examDef.examId);
            if (customMatch && onSelectCustomExam) {
              await onSelectCustomExam(customMatch);
              return;
            }
            if (onBrowseCourseExams) {
              onBrowseCourseExams(course.subject);
              return;
            }
            await onSelectCourseExam(examDef.examId);
          }

          function handleAttemptClick() {
            if (selectedExam) {
              void launchExamDefinition(selectedExam);
              return;
            }

            if (officialExams.length === 1) {
              void launchExamDefinition(officialExams[0]);
            } else if (officialExams.length > 1 && onBrowseCourseExams) {
              onBrowseCourseExams(course.subject);
            } else if (officialExams.length === 0 && customCourseExams.length === 1) {
              void launchExamDefinition(customCourseExams[0]);
            } else if (bundledCASlugs.has(course.slug)) {
              void onSelectCourseExam(course.slug);
            } else if (onBrowseCourseExams) {
              onBrowseCourseExams(course.subject);
            } else {
              void onSelectCourseExam(course.slug);
            }
          }

          return (
            <article
              key={course.slug}
              aria-label={`${course.courseName} Leaderboard`}
              className={`icab-glass-course-board icab-card-enter flex flex-col justify-between overflow-hidden rounded-2xl p-5 ${
                visibleCourses.length === 7 && idx === 6 ? 'lg:col-span-2' : ''
              }`}
            >
              <div className="relative z-10 space-y-3.5">
                {/* Course Card Header */}
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/75 pb-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${getSubjectBadgeClass(
                          course.subject,
                        )}`}
                      >
                        {course.subject}
                      </span>
                      <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50/85 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 tabular-nums">
                        {LEADERBOARD_MIN_PERCENTAGE}%+ to rank
                      </span>
                      {officialExams.length > 1 && isCourseOverall && (
                        <span className="inline-flex items-center rounded-full border border-sky-200/80 bg-sky-50/85 px-2 py-0.5 text-[11px] font-semibold text-sky-900 tabular-nums">
                          {officialExams.length} official exams
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 sm:text-lg">
                      {course.courseName}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-white/85 bg-white/70 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
                      {entries.length}{' '}
                      {entries.length === 1 ? 'student' : 'students'}
                    </span>
                    <button
                      type="button"
                      onClick={handleAttemptClick}
                      className="icab-btn-dynamic icab-glass-blue inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
                    >
                      Attempt
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Inline Exam Selector (shown when a course has multiple exams or Custom Exams) */}
                {(orderedTabs.length > 1 || customCourseExams.length > 0) && (
                  <div className="space-y-2">
                    <div
                      role="group"
                      aria-label={`${course.courseName} exam rankings selector`}
                      className="flex flex-wrap gap-1.5"
                    >
                      <button
                        type="button"
                        aria-pressed={isCourseOverall}
                        onClick={() =>
                          setSelectedExamByCourse((prev) => ({
                            ...prev,
                            [course.slug]: 'overall',
                          }))
                        }
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          isCourseOverall
                            ? 'bg-[#004F81] text-white shadow-2xs'
                            : 'border border-white/80 bg-white/70 text-slate-700 hover:bg-white'
                        }`}
                      >
                        Course Overall
                      </button>

                      {orderedTabs.map((exam) => {
                        const active = selectedExam?.examId === exam.examId;
                        const label = formatExamPillLabel(exam, course.courseName);
                        return (
                          <button
                            key={exam.examId}
                            type="button"
                            aria-pressed={active}
                            title={exam.title}
                            onClick={() =>
                              setSelectedExamByCourse((prev) => ({
                                ...prev,
                                [course.slug]: exam.examId,
                              }))
                            }
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              active
                                ? 'bg-[#004F81] text-white shadow-2xs'
                                : 'border border-white/80 bg-white/70 text-slate-700 hover:bg-white'
                            }`}
                          >
                            <span>{label}</span>
                            {!exam.isOfficial && (
                              <span
                                className={`rounded-full px-1.5 py-0 text-[9px] font-semibold uppercase tracking-wide ${
                                  active
                                    ? 'bg-white/20 text-white'
                                    : 'bg-slate-200/80 text-slate-600'
                                }`}
                              >
                                Custom
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedExam && !selectedExam.isOfficial && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white/65 px-3 py-1.5 text-[11px] text-slate-700">
                        <span className="font-medium text-slate-800">
                          {selectedExam.title}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Custom · Not in Course Overall
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Ranked Students Table / Empty State */}
                {entries.length === 0 ? (
                  <div className="icab-glass-course-row flex flex-col items-center justify-center rounded-xl px-4 py-6 text-center">
                    <Award
                      className="h-6 w-6 text-[#00629E]/75"
                      aria-hidden="true"
                    />
                    <p className="mt-2 text-sm font-medium text-slate-800">
                      No qualifying attempts yet
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                      Score {LEADERBOARD_MIN_PERCENTAGE}%+ (at least{' '}
                      {formatScore(
                        Math.ceil(
                          (activeTotalMarks * LEADERBOARD_MIN_PERCENTAGE) / 100,
                        ),
                      )}{' '}
                      / {formatScore(activeTotalMarks)} marks) to claim #1.
                    </p>
                  </div>
                ) : (
                  renderEntriesList(course.courseName, entries, {
                    isCourseOverall,
                    multiExamCourse: officialExams.length > 1,
                  })
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Standalone Custom Exams outside the 7 ICAB courses (only shown when present) */}
      {selectedSlug === 'all' && standaloneCustomExams.length > 0 && (
        <div className="space-y-3 pt-1">
          <h3 className="text-sm font-semibold text-slate-800">
            Other Custom Exam Leaderboards
          </h3>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {standaloneCustomExams.map((exam) => {
              const entries = examBoards[exam.examId] ?? [];
              const customMatch = customExamById.get(exam.examId);
              return (
                <article
                  key={exam.examId}
                  aria-label={`${exam.title} Leaderboard`}
                  className="icab-glass-course-board icab-card-enter flex flex-col justify-between overflow-hidden rounded-2xl p-5"
                >
                  <div className="relative z-10 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/75 pb-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${getSubjectBadgeClass(
                              exam.subject,
                            )}`}
                          >
                            {exam.subject}
                          </span>
                          <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Custom · Standalone ranking
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-slate-900">
                          {exam.title}
                        </h4>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-white/85 bg-white/70 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
                          {entries.length}{' '}
                          {entries.length === 1 ? 'student' : 'students'}
                        </span>
                        {customMatch && onSelectCustomExam && (
                          <button
                            type="button"
                            onClick={() => void onSelectCustomExam(customMatch)}
                            className="icab-btn-dynamic icab-glass-blue inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
                          >
                            Attempt
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {entries.length === 0 ? (
                      <div className="icab-glass-course-row flex flex-col items-center justify-center rounded-xl px-4 py-6 text-center">
                        <Award
                          className="h-6 w-6 text-[#00629E]/75"
                          aria-hidden="true"
                        />
                        <p className="mt-2 text-sm font-medium text-slate-800">
                          No qualifying attempts yet
                        </p>
                      </div>
                    ) : (
                      renderEntriesList(exam.title, entries, {
                        isCourseOverall: false,
                        multiExamCourse: false,
                      })
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
