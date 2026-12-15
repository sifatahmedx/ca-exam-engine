import {
  LEADERBOARD_API_URL,
  LEADERBOARD_MIN_PERCENTAGE,
  OFFICIAL_LEADERBOARD_COURSES,
  isOfficialLeaderboardCourse,
  type OfficialLeaderboardCourse,
} from '../config/leaderboard';
import type {
  AnswerValue,
  LeaderboardData,
  LeaderboardEntry,
  LeaderboardSubmitOutcome,
} from '../domain/types';

export const STUDENT_NAME_STORAGE_KEY = 'ca_exam_engine:student_name:v1';
export const LEADERBOARD_LOCAL_STORAGE_KEY = 'ca_exam_engine:leaderboard_local:v1';
const MAX_STUDENT_NAME_LENGTH = 40;

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function normalizeStudentName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, MAX_STUDENT_NAME_LENGTH);
}

function stripDiacritics(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Distinguishes stylized code names / handles (e.g. `Agent_007`, `@Gemini`, `_neo_`, `x_x`)
 * from regular human names so code names keep distinct syntax while human name variants merge.
 */
export function isCodeName(raw: string): boolean {
  const name = normalizeStudentName(raw);
  if (!name) return false;
  if (/\d/.test(name)) return true;

  const asciiFolded = stripDiacritics(name);
  if (/[^a-zA-Z\u0980-\u09FF\s.'\-_,]/.test(asciiFolded)) return true;
  if (/^[_-]|[_-]$/.test(name)) return true;

  const tokens = name.split(/[\s.'\-_,]+/).filter(Boolean);
  if (tokens.length >= 2 && tokens.every((token) => token.length === 1)) {
    return true;
  }

  return false;
}

export function toStudentKey(name: string): string {
  const normalized = normalizeStudentName(name);
  if (!normalized) return '';
  if (isCodeName(normalized)) {
    return `code:${normalized}`;
  }

  const collapsed = stripDiacritics(normalized)
    .toLowerCase()
    .replace(/[\s.'\-_,]+/g, '');
  return collapsed ? `name:${collapsed}` : `code:${normalized}`;
}

export function loadSavedStudentName(): string {
  const storage = getStorage();
  if (!storage) return '';
  try {
    const raw = storage.getItem(STUDENT_NAME_STORAGE_KEY);
    return typeof raw === 'string' ? normalizeStudentName(raw) : '';
  } catch {
    return '';
  }
}

export function saveStudentName(rawName: string): void {
  const storage = getStorage();
  if (!storage) return;
  const normalized = normalizeStudentName(rawName);
  try {
    if (normalized.length > 0) {
      storage.setItem(STUDENT_NAME_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore storage quota / security errors
  }
}

export function createEmptyLeaderboardData(): LeaderboardData {
  const data: LeaderboardData = {};
  for (const course of OFFICIAL_LEADERBOARD_COURSES) {
    data[course.slug] = [];
  }
  return data;
}

export function isBetterLeaderboardEntry(
  candidate: LeaderboardEntry,
  existing: LeaderboardEntry,
): boolean {
  const pctDiff = candidate.percentage - existing.percentage;
  if (Math.abs(pctDiff) > 1e-9) {
    return pctDiff > 0;
  }

  const marksDiff = candidate.earnedMarks - existing.earnedMarks;
  if (Math.abs(marksDiff) > 1e-9) {
    return marksDiff > 0;
  }

  if (candidate.timeTakenSeconds !== existing.timeTakenSeconds) {
    return candidate.timeTakenSeconds < existing.timeTakenSeconds;
  }

  return candidate.submittedAt < existing.submittedAt;
}

export function sortLeaderboardEntries(
  entries: readonly LeaderboardEntry[],
): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    const pctDiff = b.percentage - a.percentage;
    if (Math.abs(pctDiff) > 1e-9) return pctDiff;

    const marksDiff = b.earnedMarks - a.earnedMarks;
    if (Math.abs(marksDiff) > 1e-9) return marksDiff;

    if (a.timeTakenSeconds !== b.timeTakenSeconds) {
      return a.timeTakenSeconds - b.timeTakenSeconds;
    }

    return a.submittedAt - b.submittedAt;
  });
}

function sanitizeLeaderboardEntry(
  raw: unknown,
  allowedSlugs?: ReadonlySet<string>,
): LeaderboardEntry | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const courseSlug = typeof record.courseSlug === 'string' ? record.courseSlug : '';
  const slugAllowed = allowedSlugs
    ? allowedSlugs.has(courseSlug)
    : isOfficialLeaderboardCourse(courseSlug);
  if (!slugAllowed) return null;

  const studentName =
    typeof record.studentName === 'string'
      ? normalizeStudentName(record.studentName)
      : '';
  if (!studentName) return null;

  const studentKey = toStudentKey(studentName);
  if (!studentKey) return null;

  const earnedMarks = Number(record.earnedMarks);
  const totalMarks = Number(record.totalMarks);
  const percentage = Number(record.percentage);
  const timeTakenSeconds = Number(record.timeTakenSeconds);
  const submittedAt = Number(record.submittedAt);

  if (
    !Number.isFinite(earnedMarks) ||
    !Number.isFinite(totalMarks) ||
    !Number.isFinite(percentage) ||
    !Number.isFinite(timeTakenSeconds) ||
    !Number.isFinite(submittedAt) ||
    totalMarks <= 0 ||
    percentage < LEADERBOARD_MIN_PERCENTAGE ||
    timeTakenSeconds < 0
  ) {
    return null;
  }

  return {
    courseSlug,
    studentName,
    studentKey,
    earnedMarks,
    totalMarks,
    percentage,
    timeTakenSeconds,
    submittedAt,
  };
}

function parseCourseDefinitions(
  raw: unknown,
): OfficialLeaderboardCourse[] | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.courseDefinitions)) return undefined;

  const parsed: OfficialLeaderboardCourse[] = [];
  for (const item of record.courseDefinitions) {
    if (typeof item !== 'object' || item === null) continue;
    const def = item as Record<string, unknown>;
    const slug = typeof def.slug === 'string' ? def.slug.trim() : '';
    const courseName =
      typeof def.courseName === 'string' ? def.courseName.trim() : '';
    const shortLabel =
      typeof def.shortLabel === 'string' ? def.shortLabel.trim() : '';
    const subject = typeof def.subject === 'string' ? def.subject.trim() : '';
    const totalMarks = Number(def.totalMarks);

    if (
      !slug ||
      !courseName ||
      !shortLabel ||
      !subject ||
      !Number.isFinite(totalMarks) ||
      totalMarks <= 0
    ) {
      continue;
    }

    parsed.push({ slug, courseName, shortLabel, subject, totalMarks });
  }

  return parsed.length > 0 ? parsed : undefined;
}

function normalizeLeaderboardPayload(
  raw: unknown,
  courseList: readonly OfficialLeaderboardCourse[] = OFFICIAL_LEADERBOARD_COURSES,
): LeaderboardData {
  const result: LeaderboardData = {};
  const allowedSlugs = new Set(courseList.map((course) => course.slug));
  for (const course of courseList) {
    result[course.slug] = [];
  }

  if (typeof raw !== 'object' || raw === null) return result;
  const record = raw as Record<string, unknown>;
  const coursesObj =
    typeof record.courses === 'object' && record.courses !== null
      ? (record.courses as Record<string, unknown>)
      : record;

  for (const course of courseList) {
    const rawList = coursesObj[course.slug];
    if (!Array.isArray(rawList)) continue;

    const bestByStudent = new Map<string, LeaderboardEntry>();
    for (const item of rawList) {
      const sanitized = sanitizeLeaderboardEntry(item, allowedSlugs);
      if (!sanitized || sanitized.courseSlug !== course.slug) continue;
      const existing = bestByStudent.get(sanitized.studentKey);
      if (!existing || isBetterLeaderboardEntry(sanitized, existing)) {
        bestByStudent.set(sanitized.studentKey, sanitized);
      }
    }
    result[course.slug] = sortLeaderboardEntries(Array.from(bestByStudent.values()));
  }

  return result;
}

export function loadLocalLeaderboard(): LeaderboardData {
  const storage = getStorage();
  if (!storage) return createEmptyLeaderboardData();
  try {
    const raw = storage.getItem(LEADERBOARD_LOCAL_STORAGE_KEY);
    if (!raw) return createEmptyLeaderboardData();
    return normalizeLeaderboardPayload(JSON.parse(raw));
  } catch {
    return createEmptyLeaderboardData();
  }
}

export function saveLocalLeaderboard(data: LeaderboardData): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(
      LEADERBOARD_LOCAL_STORAGE_KEY,
      JSON.stringify(normalizeLeaderboardPayload(data)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertLocalLeaderboardEntry(entry: LeaderboardEntry): {
  updated: boolean;
  data: LeaderboardData;
} {
  const data = loadLocalLeaderboard();
  if (
    !isOfficialLeaderboardCourse(entry.courseSlug) ||
    entry.percentage < LEADERBOARD_MIN_PERCENTAGE ||
    !entry.studentName
  ) {
    return { updated: false, data };
  }

  const canonicalKey = toStudentKey(entry.studentName);
  if (!canonicalKey) {
    return { updated: false, data };
  }
  const normalizedEntry: LeaderboardEntry =
    entry.studentKey === canonicalKey
      ? entry
      : { ...entry, studentKey: canonicalKey };

  const courseEntries = [...(data[normalizedEntry.courseSlug] ?? [])];
  const existingIdx = courseEntries.findIndex(
    (item) => item.studentKey === canonicalKey,
  );

  let updated = false;
  if (existingIdx === -1) {
    courseEntries.push(normalizedEntry);
    updated = true;
  } else if (isBetterLeaderboardEntry(normalizedEntry, courseEntries[existingIdx])) {
    courseEntries[existingIdx] = normalizedEntry;
    updated = true;
  }

  if (updated) {
    data[normalizedEntry.courseSlug] = sortLeaderboardEntries(courseEntries);
    saveLocalLeaderboard(data);
  }

  return { updated, data };
}

export function findStudentRank(
  data: LeaderboardData,
  courseSlug: string,
  studentKey: string,
): { rank?: number; totalRanked: number } {
  const list = data[courseSlug] ?? [];
  const idx = list.findIndex((item) => item.studentKey === studentKey);
  return {
    rank: idx >= 0 ? idx + 1 : undefined,
    totalRanked: list.length,
  };
}

export interface FetchLeaderboardResult {
  data: LeaderboardData;
  courseDefinitions?: OfficialLeaderboardCourse[];
  mode: 'online' | 'local';
  error?: string;
}

export async function fetchLeaderboard(
  apiUrlOverride?: string,
): Promise<FetchLeaderboardResult> {
  const apiUrl = (apiUrlOverride ?? LEADERBOARD_API_URL).trim();
  if (!apiUrl) {
    return { data: loadLocalLeaderboard(), mode: 'local' };
  }

  try {
    const separator = apiUrl.includes('?') ? '&' : '?';
    const response = await fetch(`${apiUrl}${separator}_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload: unknown = await response.json();
    const courseDefinitions = parseCourseDefinitions(payload);
    const normalized = normalizeLeaderboardPayload(
      payload,
      courseDefinitions ?? OFFICIAL_LEADERBOARD_COURSES,
    );
    saveLocalLeaderboard(normalized);
    return {
      data: normalized,
      ...(courseDefinitions ? { courseDefinitions } : {}),
      mode: 'online',
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? `Live leaderboard is temporarily unreachable (${error.message}). Showing cached scores on this device.`
        : 'Live leaderboard is temporarily unreachable. Showing cached scores on this device.';
    return {
      data: loadLocalLeaderboard(),
      mode: 'local',
      error: message,
    };
  }
}

function resolveApiBaseUrl(apiUrlOverride?: string): string {
  const candidate = (apiUrlOverride ?? LEADERBOARD_API_URL).trim();
  if (!candidate) return '';
  return candidate.replace(/\/api\/leaderboard\/?$/i, '').replace(/\/+$/, '');
}

export interface StartServerAttemptParams {
  courseSlug: string;
  studentName: string;
  durationMinutes: number;
}

export async function startServerAttempt(
  params: StartServerAttemptParams,
  apiUrlOverride?: string,
): Promise<string | null> {
  const apiBase = resolveApiBaseUrl(apiUrlOverride);
  if (!apiBase) return null;

  const normalizedName = normalizeStudentName(params.studentName);
  if (!isOfficialLeaderboardCourse(params.courseSlug) || !normalizedName) {
    return null;
  }

  try {
    const response = await fetch(`${apiBase}/api/attempts/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        courseSlug: params.courseSlug,
        studentName: normalizedName,
        durationMinutes: params.durationMinutes,
      }),
    });
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as {
      ok?: boolean;
      attemptToken?: unknown;
    };
    return typeof payload.attemptToken === 'string' && payload.attemptToken.length > 0
      ? payload.attemptToken
      : null;
  } catch {
    return null;
  }
}

export interface SubmitLeaderboardScoreParams {
  courseSlug?: string;
  studentName?: string;
  serverAttemptToken?: string;
  answers?: Record<number, AnswerValue>;
  earnedMarks: number;
  totalMarks: number;
  percentage: number;
  timeTakenSeconds: number;
  submittedAt: number;
  isRetryAttempt?: boolean;
}

export async function submitLeaderboardScore(
  params: SubmitLeaderboardScoreParams,
  apiUrlOverride?: string,
): Promise<LeaderboardSubmitOutcome> {
  const apiBase = resolveApiBaseUrl(apiUrlOverride);
  const normalizedName = normalizeStudentName(params.studentName ?? '');
  if (
    params.isRetryAttempt ||
    !isOfficialLeaderboardCourse(params.courseSlug) ||
    normalizedName.length === 0
  ) {
    return {
      status: 'ineligible',
      mode: apiBase ? 'online' : 'local',
      message: '',
    };
  }

  const course = OFFICIAL_LEADERBOARD_COURSES.find(
    (c) => c.slug === params.courseSlug,
  );
  const courseTitle = course?.shortLabel ?? 'this course';

  if (params.percentage < LEADERBOARD_MIN_PERCENTAGE) {
    return {
      status: 'below-threshold',
      mode: apiBase ? 'online' : 'local',
      message: `Score at least ${LEADERBOARD_MIN_PERCENTAGE}% of total allocated marks to qualify for the ${courseTitle} Leaderboard.`,
    };
  }

  const entry: LeaderboardEntry = {
    courseSlug: params.courseSlug,
    studentName: normalizedName,
    studentKey: toStudentKey(normalizedName),
    earnedMarks: params.earnedMarks,
    totalMarks: params.totalMarks,
    percentage: params.percentage,
    timeTakenSeconds: Math.max(0, Math.round(params.timeTakenSeconds)),
    submittedAt: params.submittedAt,
  };

  const localResult = upsertLocalLeaderboardEntry(entry);
  const localRank = findStudentRank(
    localResult.data,
    entry.courseSlug,
    entry.studentKey,
  );

  if (!apiBase) {
    return {
      status: 'local-only',
      mode: 'local',
      rank: localRank.rank,
      totalRanked: localRank.totalRanked,
      message: localResult.updated
        ? `${courseTitle} Leaderboard updated locally for ${normalizedName}${localRank.rank ? ` (#${localRank.rank} of ${localRank.totalRanked})` : ''}.`
        : `${courseTitle} score qualified (33%+); kept your higher personal best locally${localRank.rank ? ` (#${localRank.rank} of ${localRank.totalRanked})` : ''}.`,
    };
  }

  if (!params.serverAttemptToken) {
    return {
      status: 'local-only',
      mode: 'local',
      rank: localRank.rank,
      totalRanked: localRank.totalRanked,
      message: `${courseTitle} score saved on this device (start a fresh attempt while online to submit verified rankings).`,
    };
  }

  try {
    const response = await fetch(`${apiBase}/api/attempts/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        attemptToken: params.serverAttemptToken,
        answers: params.answers ?? {},
      }),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload = (await response.json()) as {
      ok?: boolean;
      status?: string;
      courseDefinitions?: unknown;
      courses?: unknown;
    };

    if (payload.status === 'below-threshold') {
      return {
        status: 'below-threshold',
        mode: 'online',
        message: `Score at least ${LEADERBOARD_MIN_PERCENTAGE}% of total allocated marks to qualify for the ${courseTitle} Leaderboard.`,
      };
    }

    const courseDefinitions = parseCourseDefinitions(payload);
    const normalized = payload.courses
      ? normalizeLeaderboardPayload(
          payload,
          courseDefinitions ?? OFFICIAL_LEADERBOARD_COURSES,
        )
      : localResult.data;
    if (payload.courses) {
      saveLocalLeaderboard(normalized);
    }
    const onlineRank = findStudentRank(
      normalized,
      entry.courseSlug,
      entry.studentKey,
    );

    if (payload.status === 'kept-better') {
      return {
        status: 'kept-better',
        mode: 'online',
        rank: onlineRank.rank,
        totalRanked: onlineRank.totalRanked,
        message: `Your ${courseTitle} score qualified (33%+); kept your higher personal best${onlineRank.rank ? ` (#${onlineRank.rank} of ${onlineRank.totalRanked})` : ' on the Leaderboard'}.`,
      };
    }
    return {
      status: 'updated',
      mode: 'online',
      rank: onlineRank.rank,
      totalRanked: onlineRank.totalRanked,
      message: `${courseTitle} Leaderboard updated for ${normalizedName}${onlineRank.rank ? ` — Ranked #${onlineRank.rank} of ${onlineRank.totalRanked}!` : '!'}`,
    };
  } catch {
    return {
      status: 'local-only',
      mode: 'local',
      rank: localRank.rank,
      totalRanked: localRank.totalRanked,
      message: `${courseTitle} personal best saved on this device (live sync unavailable right now).`,
    };
  }
}
