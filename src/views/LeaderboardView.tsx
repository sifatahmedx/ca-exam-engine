import { useCallback, useEffect, useMemo, useState } from 'react';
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
  type OfficialLeaderboardCourse,
} from '../config/leaderboard';
import type { LeaderboardData, LeaderboardEntry } from '../domain/types';
import {
  createEmptyLeaderboardData,
  fetchLeaderboard,
  loadSavedStudentName,
  toStudentKey,
} from '../storage/leaderboard';
import { formatPercentage, formatScore } from '../utils/format';
import { getSubjectBadgeClass } from '../utils/subjects';

export interface LeaderboardViewProps {
  onBackToExams: () => void;
  onSelectCourseExam: (slug: string) => void;
}

function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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

const AUTO_REFRESH_INTERVAL_MS = 15_000;

function formatSyncTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function LeaderboardView({
  onBackToExams,
  onSelectCourseExam,
}: LeaderboardViewProps) {
  const [courses, setCourses] = useState<readonly OfficialLeaderboardCourse[]>(
    OFFICIAL_LEADERBOARD_COURSES,
  );
  const [data, setData] = useState<LeaderboardData>(() =>
    createEmptyLeaderboardData(),
  );
  const [mode, setMode] = useState<'online' | 'local'>(() =>
    LEADERBOARD_API_URL ? 'online' : 'local',
  );
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | undefined>(undefined);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>('all');

  const savedName = useMemo(() => loadSavedStudentName(), []);
  const savedStudentKey = savedName ? toStudentKey(savedName) : '';

  const refresh = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    if (!silent) {
      setLoading(true);
    }
    const res = await fetchLeaderboard();
    if (res.courseDefinitions && res.courseDefinitions.length > 0) {
      setCourses(res.courseDefinitions);
    }
    setData(res.data);
    setMode(res.mode);
    setSyncError(res.error);
    if (res.mode === 'online' && !res.error) {
      setLastSyncedAt(Date.now());
    }
    if (!silent) {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!LEADERBOARD_API_URL) return;

    const triggerVisibleSync = () => {
      if (document.visibilityState === 'visible') {
        void refresh({ silent: true });
      }
    };

    const intervalId = window.setInterval(
      triggerVisibleSync,
      AUTO_REFRESH_INTERVAL_MS,
    );
    window.addEventListener('focus', triggerVisibleSync);
    document.addEventListener('visibilitychange', triggerVisibleSync);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', triggerVisibleSync);
      document.removeEventListener('visibilitychange', triggerVisibleSync);
    };
  }, [refresh]);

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

  return (
    <section
      aria-label="Course Leaderboards"
      className="space-y-5"
    >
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
                7 separate ICAB course rankings · Auto-updates live at{' '}
                {LEADERBOARD_MIN_PERCENTAGE}%+ of allocated marks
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
              onClick={() => void refresh()}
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
              Ranks each student&apos;s best full attempt per course (faster time breaks
              ties). Partial Retry &amp; custom exams are excluded.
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
          const entries: LeaderboardEntry[] = data[course.slug] ?? [];
          return (
            <article
              key={course.slug}
              aria-label={`${course.courseName} Leaderboard`}
              className={`icab-glass-course-board icab-card-enter flex flex-col justify-between overflow-hidden rounded-2xl p-5 ${
                visibleCourses.length === 7 && idx === 6 ? 'lg:col-span-2' : ''
              }`}
            >
              <div className="relative z-10 space-y-4">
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
                      onClick={() => onSelectCourseExam(course.slug)}
                      className="icab-btn-dynamic icab-glass-blue inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
                    >
                      Attempt
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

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
                          (course.totalMarks * LEADERBOARD_MIN_PERCENTAGE) / 100,
                        ),
                      )}{' '}
                      / {course.totalMarks} marks) to claim #1.
                    </p>
                  </div>
                ) : (
                  <ol
                    aria-label={`${course.courseName} rankings`}
                    className="space-y-2"
                  >
                    {entries.map((entry, rowIdx) => {
                      const rank = rowIdx + 1;
                      const isSelf =
                        savedStudentKey !== '' &&
                        entry.studentKey === savedStudentKey;
                      return (
                        <li
                          key={`${entry.courseSlug}-${entry.studentKey}`}
                          className={`icab-glass-course-row flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 transition-colors ${
                            isSelf
                              ? 'ring-2 ring-[#00629E]/35 bg-white/80'
                              : ''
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

                          <div className="flex items-center gap-3 text-xs tabular-nums">
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {formatDurationCompact(entry.timeTakenSeconds)}
                            </span>
                            <span className="text-slate-600">
                              {formatScore(entry.earnedMarks)} /{' '}
                              {formatScore(entry.totalMarks)}
                            </span>
                            <span className="rounded-full border border-[#00629E]/20 bg-[#00629E]/10 px-2.5 py-0.5 font-bold text-[#004F81]">
                              {formatPercentage(entry.percentage)}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
