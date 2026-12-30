import {
  LEADERBOARD_API_URL,
  LEADERBOARD_MIN_PERCENTAGE,
  OFFICIAL_LEADERBOARD_COURSES,
  isOfficialLeaderboardCourse,
  type OfficialLeaderboardCourse,
} from '../config/leaderboard';
import { validateExamData } from '../domain/parser';
import type {
  AnswerValue,
  Exam,
  ExamLeaderboardData,
  LeaderboardData,
  LeaderboardEntry,
  LeaderboardExamDefinition,
  LeaderboardSubmitOutcome,
} from '../domain/types';

export const STUDENT_NAME_STORAGE_KEY = 'ca_exam_engine:student_name:v1';
export const LEADERBOARD_LOCAL_STORAGE_KEY = 'ca_exam_engine:leaderboard_local:v1';
export const LEADERBOARD_EXAMS_LOCAL_STORAGE_KEY =
  'ca_exam_engine:leaderboard_exams_local:v1';
export const LEADERBOARD_META_LOCAL_STORAGE_KEY =
  'ca_exam_engine:leaderboard_meta_local:v1';

const MAX_STUDENT_NAME_LENGTH = 40;
const LEADERBOARD_MEMORY_CACHE_TTL_MS = 10_000;

interface LeaderboardMetaCache {
  courseDefinitions?: OfficialLeaderboardCourse[];
  examDefinitions?: LeaderboardExamDefinition[];
}

interface CachedLeaderboardSnapshot {
  data: LeaderboardData;
  courseDefinitions?: OfficialLeaderboardCourse[];
  examDefinitions?: LeaderboardExamDefinition[];
  exams: ExamLeaderboardData;
  mode: 'online' | 'local';
  fetchedAt: number;
}

let memorySnapshotCache: CachedLeaderboardSnapshot | null = null;

export function clearLeaderboardMemoryCache(): void {
  memorySnapshotCache = null;
}

function roundNumber(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function round4(value: number): number {
  return roundNumber(value, 4);
}

function round2(value: number): number {
  return roundNumber(value, 2);
}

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

export function getDefaultLeaderboardExamDefinitions(): LeaderboardExamDefinition[] {
  return OFFICIAL_LEADERBOARD_COURSES.map((course) => ({
    examId: course.slug,
    courseSlug: course.slug,
    title: course.courseName,
    subject: course.subject,
    totalMarks: course.totalMarks,
    examKind: 'official',
    isOfficial: true,
  }));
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

export function sortCourseLeaderboardEntries(
  entries: readonly LeaderboardEntry[],
): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    const marksDiff = b.earnedMarks - a.earnedMarks;
    if (Math.abs(marksDiff) > 1e-9) return marksDiff;

    const avgDiff =
      (b.averagePercentage ?? b.percentage) - (a.averagePercentage ?? a.percentage);
    if (Math.abs(avgDiff) > 1e-9) return avgDiff;

    if (a.timeTakenSeconds !== b.timeTakenSeconds) {
      return a.timeTakenSeconds - b.timeTakenSeconds;
    }

    return a.submittedAt - b.submittedAt;
  });
}

/**
 * Computes the unified Course Overall leaderboard from per-exam best qualifying
 * attempts across all official/approved exams belonging to `courseSlug`.
 *
 * Rules:
 * - Only official/approved exams (`exam.isOfficial && exam.courseSlug === courseSlug`) count.
 * - Each exam entry must meet `minPercentage` (default 33%).
 * - 1 qualifying official exam is enough to appear.
 * - Cumulative marks = sum of best earned marks; denominator = sum of total marks across all official exams.
 * - Tie-breakers: higher attempted average % -> faster total time -> earlier timestamp reaching score.
 */
export function computeCourseLeaderboard(
  courseSlug: string,
  officialExams: readonly LeaderboardExamDefinition[],
  examEntriesByExamId: ExamLeaderboardData,
  minPercentage = LEADERBOARD_MIN_PERCENTAGE,
): LeaderboardEntry[] {
  const courseOfficialExams = officialExams.filter(
    (exam) => exam.isOfficial && exam.courseSlug === courseSlug,
  );
  if (courseOfficialExams.length === 0) return [];

  const totalCourseMarks = round4(
    courseOfficialExams.reduce((sum, exam) => sum + exam.totalMarks, 0),
  );
  const byStudent = new Map<string, LeaderboardEntry[]>();

  for (const examDef of courseOfficialExams) {
    const examEntries = Object.hasOwn(examEntriesByExamId, examDef.examId)
      ? examEntriesByExamId[examDef.examId]
      : [];
    for (const item of examEntries) {
      if (item.percentage < minPercentage || item.totalMarks <= 0) continue;
      const list = byStudent.get(item.studentKey);
      if (list) {
        list.push(item);
      } else {
        byStudent.set(item.studentKey, [item]);
      }
    }
  }

  const aggregated: LeaderboardEntry[] = [];
  for (const [studentKey, studentEntries] of byStudent.entries()) {
    const earnedMarks = round4(
      studentEntries.reduce((sum, item) => sum + item.earnedMarks, 0),
    );
    const attemptedTotalMarks = round4(
      studentEntries.reduce((sum, item) => sum + item.totalMarks, 0),
    );
    const timeTakenSeconds = studentEntries.reduce(
      (sum, item) => sum + Math.max(0, Math.round(item.timeTakenSeconds)),
      0,
    );
    let latest = studentEntries[0];
    for (const item of studentEntries) {
      if (item.submittedAt >= latest.submittedAt) {
        latest = item;
      }
    }
    const denominator = totalCourseMarks > 0 ? totalCourseMarks : attemptedTotalMarks;
    aggregated.push({
      courseSlug,
      studentKey,
      studentName: latest.studentName,
      earnedMarks,
      totalMarks: denominator,
      percentage: denominator > 0 ? round2((earnedMarks / denominator) * 100) : 0,
      averagePercentage:
        attemptedTotalMarks > 0
          ? round2((earnedMarks / attemptedTotalMarks) * 100)
          : 0,
      examsCompleted: studentEntries.length,
      totalOfficialExams: courseOfficialExams.length,
      timeTakenSeconds,
      submittedAt: latest.submittedAt,
    });
  }

  return sortCourseLeaderboardEntries(aggregated);
}

function sanitizeLeaderboardEntry(
  raw: unknown,
  allowedSlugs?: ReadonlySet<string>,
  options?: { allowAnyExamId?: boolean },
): LeaderboardEntry | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const examId =
    typeof record.examId === 'string' && record.examId.trim().length > 0
      ? record.examId.trim()
      : undefined;
  const courseSlug = typeof record.courseSlug === 'string' ? record.courseSlug : '';

  if (!options?.allowAnyExamId) {
    const slugAllowed = allowedSlugs
      ? allowedSlugs.has(courseSlug)
      : isOfficialLeaderboardCourse(courseSlug);
    if (!slugAllowed) return null;
  } else if (!examId && !courseSlug) {
    return null;
  }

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
    timeTakenSeconds < 0
  ) {
    return null;
  }

  const averagePercentage =
    typeof record.averagePercentage === 'number' &&
    Number.isFinite(record.averagePercentage)
      ? record.averagePercentage
      : undefined;
  const examsCompleted =
    typeof record.examsCompleted === 'number' &&
    Number.isFinite(record.examsCompleted) &&
    record.examsCompleted >= 1
      ? Math.round(record.examsCompleted)
      : undefined;
  const totalOfficialExams =
    typeof record.totalOfficialExams === 'number' &&
    Number.isFinite(record.totalOfficialExams) &&
    record.totalOfficialExams >= 1
      ? Math.round(record.totalOfficialExams)
      : undefined;

  // Course-aggregated entries can have overall percentage < 33% when only 1 of N
  // official exams has been taken, as long as that exam itself met 33%+.
  const isAggregatedCourseRow =
    examsCompleted !== undefined &&
    totalOfficialExams !== undefined &&
    totalOfficialExams > 1;
  if (!isAggregatedCourseRow && percentage < LEADERBOARD_MIN_PERCENTAGE) {
    return null;
  }
  if (
    isAggregatedCourseRow &&
    averagePercentage !== undefined &&
    averagePercentage < LEADERBOARD_MIN_PERCENTAGE
  ) {
    return null;
  }

  return {
    courseSlug: courseSlug || examId || '',
    ...(examId ? { examId } : {}),
    studentName,
    studentKey,
    earnedMarks,
    totalMarks,
    percentage,
    ...(averagePercentage !== undefined ? { averagePercentage } : {}),
    ...(examsCompleted !== undefined ? { examsCompleted } : {}),
    ...(totalOfficialExams !== undefined ? { totalOfficialExams } : {}),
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
    const officialExamCount =
      typeof def.officialExamCount === 'number' &&
      Number.isFinite(def.officialExamCount) &&
      def.officialExamCount >= 0
        ? Math.round(def.officialExamCount)
        : undefined;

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

    parsed.push({
      slug,
      courseName,
      shortLabel,
      subject,
      totalMarks,
      ...(officialExamCount !== undefined ? { officialExamCount } : {}),
    });
  }

  return parsed.length > 0 ? parsed : undefined;
}

function parseExamDefinitions(
  raw: unknown,
): LeaderboardExamDefinition[] | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.examDefinitions)) return undefined;

  const parsed: LeaderboardExamDefinition[] = [];
  for (const item of record.examDefinitions) {
    if (typeof item !== 'object' || item === null) continue;
    const def = item as Record<string, unknown>;
    const examId = typeof def.examId === 'string' ? def.examId.trim() : '';
    const courseSlug =
      typeof def.courseSlug === 'string' && def.courseSlug.trim().length > 0
        ? def.courseSlug.trim()
        : null;
    const title = typeof def.title === 'string' ? def.title.trim() : '';
    const subject = typeof def.subject === 'string' ? def.subject.trim() : '';
    const totalMarks = Number(def.totalMarks);
    const examKind = def.examKind === 'custom' ? 'custom' : 'official';
    const isOfficial = Boolean(def.isOfficial);
    const addedBy =
      typeof def.addedBy === 'string' && def.addedBy.trim().length > 0
        ? normalizeStudentName(def.addedBy)
        : undefined;

    if (!examId || !title || !Number.isFinite(totalMarks) || totalMarks <= 0) {
      continue;
    }

    parsed.push({
      examId,
      courseSlug,
      title,
      subject: subject || 'General',
      totalMarks,
      examKind,
      isOfficial,
      ...(addedBy ? { addedBy } : {}),
    });
  }

  return parsed.length > 0 ? parsed : undefined;
}

function loadLocalLeaderboardMeta(): LeaderboardMetaCache {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(LEADERBOARD_META_LOCAL_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return {
      courseDefinitions: parseCourseDefinitions(parsed),
      examDefinitions: parseExamDefinitions(parsed),
    };
  } catch {
    return {};
  }
}

function saveLocalLeaderboardMeta(meta: LeaderboardMetaCache): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const existing = loadLocalLeaderboardMeta();
    const merged: LeaderboardMetaCache = {
      ...(meta.courseDefinitions ?? existing.courseDefinitions
        ? {
            courseDefinitions:
              meta.courseDefinitions ?? existing.courseDefinitions,
          }
        : {}),
      ...(meta.examDefinitions ?? existing.examDefinitions
        ? {
            examDefinitions: meta.examDefinitions ?? existing.examDefinitions,
          }
        : {}),
    };
    storage.setItem(LEADERBOARD_META_LOCAL_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota errors
  }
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
      if (
        !existing ||
        (sanitized.totalOfficialExams && sanitized.totalOfficialExams > 1
          ? sanitized.earnedMarks > existing.earnedMarks
          : isBetterLeaderboardEntry(sanitized, existing))
      ) {
        bestByStudent.set(sanitized.studentKey, sanitized);
      }
    }
    const entries = Array.from(bestByStudent.values());
    const hasMultiExam = entries.some(
      (e) => e.totalOfficialExams !== undefined && e.totalOfficialExams > 1,
    );
    result[course.slug] = hasMultiExam
      ? sortCourseLeaderboardEntries(entries)
      : sortLeaderboardEntries(entries);
  }

  return result;
}

function normalizeExamLeaderboardsPayload(raw: unknown): ExamLeaderboardData {
  const result: ExamLeaderboardData = {};
  if (typeof raw !== 'object' || raw === null) return result;
  const record = raw as Record<string, unknown>;
  const examsObj =
    typeof record.exams === 'object' && record.exams !== null
      ? (record.exams as Record<string, unknown>)
      : record;

  for (const [examId, rawList] of Object.entries(examsObj)) {
    if (!examId || !Array.isArray(rawList)) continue;
    const bestByStudent = new Map<string, LeaderboardEntry>();
    for (const item of rawList) {
      const sanitized = sanitizeLeaderboardEntry(item, undefined, {
        allowAnyExamId: true,
      });
      if (!sanitized || sanitized.percentage < LEADERBOARD_MIN_PERCENTAGE) continue;
      const normalized: LeaderboardEntry = {
        ...sanitized,
        examId: sanitized.examId || examId,
      };
      const existing = bestByStudent.get(normalized.studentKey);
      if (!existing || isBetterLeaderboardEntry(normalized, existing)) {
        bestByStudent.set(normalized.studentKey, normalized);
      }
    }
    result[examId] = sortLeaderboardEntries(Array.from(bestByStudent.values()));
  }

  return result;
}

export function loadLocalLeaderboard(): LeaderboardData {
  const storage = getStorage();
  if (!storage) return createEmptyLeaderboardData();
  try {
    const raw = storage.getItem(LEADERBOARD_LOCAL_STORAGE_KEY);
    if (!raw) return createEmptyLeaderboardData();
    const meta = loadLocalLeaderboardMeta();
    return normalizeLeaderboardPayload(
      JSON.parse(raw),
      meta.courseDefinitions ?? OFFICIAL_LEADERBOARD_COURSES,
    );
  } catch {
    return createEmptyLeaderboardData();
  }
}

export function saveLocalLeaderboard(
  data: LeaderboardData,
  courseDefinitions?: readonly OfficialLeaderboardCourse[],
): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const courses =
      courseDefinitions ??
      loadLocalLeaderboardMeta().courseDefinitions ??
      OFFICIAL_LEADERBOARD_COURSES;
    storage.setItem(
      LEADERBOARD_LOCAL_STORAGE_KEY,
      JSON.stringify(normalizeLeaderboardPayload(data, courses)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalExamLeaderboards(): ExamLeaderboardData {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(LEADERBOARD_EXAMS_LOCAL_STORAGE_KEY);
    if (!raw) return {};
    return normalizeExamLeaderboardsPayload(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveLocalExamLeaderboards(data: ExamLeaderboardData): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(
      LEADERBOARD_EXAMS_LOCAL_STORAGE_KEY,
      JSON.stringify(normalizeExamLeaderboardsPayload(data)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertLocalExamLeaderboardEntry(
  examId: string,
  entry: LeaderboardEntry,
): {
  updated: boolean;
  data: ExamLeaderboardData;
} {
  const data = loadLocalExamLeaderboards();
  if (
    !examId ||
    entry.percentage < LEADERBOARD_MIN_PERCENTAGE ||
    !entry.studentName
  ) {
    return { updated: false, data };
  }

  const canonicalKey = toStudentKey(entry.studentName);
  if (!canonicalKey) {
    return { updated: false, data };
  }

  const normalizedEntry: LeaderboardEntry = {
    ...entry,
    examId,
    studentKey: canonicalKey,
  };

  const list = [...(data[examId] ?? [])];
  const existingIdx = list.findIndex((item) => item.studentKey === canonicalKey);
  let updated = false;
  if (existingIdx === -1) {
    list.push(normalizedEntry);
    updated = true;
  } else if (isBetterLeaderboardEntry(normalizedEntry, list[existingIdx])) {
    list[existingIdx] = normalizedEntry;
    updated = true;
  }

  if (updated) {
    data[examId] = sortLeaderboardEntries(list);
    saveLocalExamLeaderboards(data);
  }

  return { updated, data };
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

export function findStudentExamRank(
  exams: ExamLeaderboardData,
  examId: string,
  studentKey: string,
): { rank?: number; totalRanked: number } {
  const list = exams[examId] ?? [];
  const idx = list.findIndex((item) => item.studentKey === studentKey);
  return {
    rank: idx >= 0 ? idx + 1 : undefined,
    totalRanked: list.length,
  };
}

export interface FetchLeaderboardResult {
  data: LeaderboardData;
  courseDefinitions?: OfficialLeaderboardCourse[];
  examDefinitions?: LeaderboardExamDefinition[];
  exams?: ExamLeaderboardData;
  mode: 'online' | 'local';
  error?: string;
  aborted?: boolean;
}

export interface FetchLeaderboardOptions {
  signal?: AbortSignal;
  forceRefresh?: boolean;
}

export function getCachedLeaderboardSnapshot(): FetchLeaderboardResult | null {
  if (!memorySnapshotCache) return null;
  return {
    data: memorySnapshotCache.data,
    ...(memorySnapshotCache.courseDefinitions
      ? { courseDefinitions: memorySnapshotCache.courseDefinitions }
      : {}),
    ...(memorySnapshotCache.examDefinitions
      ? { examDefinitions: memorySnapshotCache.examDefinitions }
      : {}),
    exams: memorySnapshotCache.exams,
    mode: memorySnapshotCache.mode,
  };
}

function updateSnapshotCaches(params: {
  data: LeaderboardData;
  exams: ExamLeaderboardData;
  courseDefinitions?: OfficialLeaderboardCourse[];
  examDefinitions?: LeaderboardExamDefinition[];
  mode: 'online' | 'local';
}): void {
  saveLocalLeaderboardMeta({
    courseDefinitions: params.courseDefinitions,
    examDefinitions: params.examDefinitions,
  });
  saveLocalLeaderboard(params.data, params.courseDefinitions);
  if (Object.keys(params.exams).length > 0) {
    saveLocalExamLeaderboards(params.exams);
  }
  const existingMeta = loadLocalLeaderboardMeta();
  memorySnapshotCache = {
    data: params.data,
    courseDefinitions:
      params.courseDefinitions ?? existingMeta.courseDefinitions,
    examDefinitions: params.examDefinitions ?? existingMeta.examDefinitions,
    exams: params.exams,
    mode: params.mode,
    fetchedAt: Date.now(),
  };
}

export async function fetchLeaderboard(
  apiUrlOverride?: string,
  options?: FetchLeaderboardOptions,
): Promise<FetchLeaderboardResult> {
  const apiUrl = (apiUrlOverride ?? LEADERBOARD_API_URL).trim();
  const cachedMeta = loadLocalLeaderboardMeta();

  if (!apiUrl) {
    return {
      data: loadLocalLeaderboard(),
      ...(cachedMeta.courseDefinitions
        ? { courseDefinitions: cachedMeta.courseDefinitions }
        : {}),
      examDefinitions:
        cachedMeta.examDefinitions ?? getDefaultLeaderboardExamDefinitions(),
      exams: loadLocalExamLeaderboards(),
      mode: 'local',
    };
  }

  // Serve fresh in-memory snapshot (e.g. immediately after POST /api/attempts/submit)
  if (
    apiUrlOverride === undefined &&
    !options?.forceRefresh &&
    memorySnapshotCache &&
    memorySnapshotCache.mode === 'online' &&
    Date.now() - memorySnapshotCache.fetchedAt < LEADERBOARD_MEMORY_CACHE_TTL_MS
  ) {
    return {
      data: memorySnapshotCache.data,
      ...(memorySnapshotCache.courseDefinitions
        ? { courseDefinitions: memorySnapshotCache.courseDefinitions }
        : {}),
      ...(memorySnapshotCache.examDefinitions
        ? { examDefinitions: memorySnapshotCache.examDefinitions }
        : {}),
      exams: memorySnapshotCache.exams,
      mode: 'online',
    };
  }

  try {
    const separator = apiUrl.includes('?') ? '&' : '?';
    const response = await fetch(`${apiUrl}${separator}_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      ...(options?.signal ? { signal: options.signal } : {}),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload: unknown = await response.json();
    const courseDefinitions = parseCourseDefinitions(payload);
    const examDefinitions = parseExamDefinitions(payload);
    const normalized = normalizeLeaderboardPayload(
      payload,
      courseDefinitions ?? OFFICIAL_LEADERBOARD_COURSES,
    );
    const normalizedExams = normalizeExamLeaderboardsPayload(payload);

    updateSnapshotCaches({
      data: normalized,
      exams: normalizedExams,
      courseDefinitions,
      examDefinitions,
      mode: 'online',
    });

    return {
      data: normalized,
      ...(courseDefinitions ? { courseDefinitions } : {}),
      ...(examDefinitions ? { examDefinitions } : {}),
      exams: normalizedExams,
      mode: 'online',
    };
  } catch (error) {
    if (options?.signal?.aborted) {
      return {
        data: memorySnapshotCache?.data ?? loadLocalLeaderboard(),
        ...(cachedMeta.courseDefinitions
          ? { courseDefinitions: cachedMeta.courseDefinitions }
          : {}),
        examDefinitions:
          cachedMeta.examDefinitions ?? getDefaultLeaderboardExamDefinitions(),
        exams: memorySnapshotCache?.exams ?? loadLocalExamLeaderboards(),
        mode: memorySnapshotCache?.mode ?? 'local',
        aborted: true,
      };
    }

    const message =
      error instanceof Error
        ? `Live leaderboard is temporarily unreachable (${error.message}). Showing cached scores on this device.`
        : 'Live leaderboard is temporarily unreachable. Showing cached scores on this device.';
    return {
      data: loadLocalLeaderboard(),
      ...(cachedMeta.courseDefinitions
        ? { courseDefinitions: cachedMeta.courseDefinitions }
        : {}),
      examDefinitions:
        cachedMeta.examDefinitions ?? getDefaultLeaderboardExamDefinitions(),
      exams: loadLocalExamLeaderboards(),
      mode: 'local',
      error: message,
    };
  }
}

function resolveApiBaseUrl(apiUrlOverride?: string | null): string | null {
  if (apiUrlOverride === null) return null;
  const candidate = (apiUrlOverride ?? LEADERBOARD_API_URL).trim();
  if (!candidate) return null;
  return candidate.replace(/\/api\/leaderboard\/?$/i, '').replace(/\/+$/, '');
}

export interface StartServerAttemptParams {
  examId?: string;
  examKind?: 'official' | 'custom';
  courseSlug?: string | null;
  studentName?: string;
  durationMinutes: number;
  anonymous?: boolean;
}

export async function startServerAttempt(
  params: StartServerAttemptParams,
  apiUrlOverride?: string | null,
): Promise<string | null> {
  const apiBase = resolveApiBaseUrl(apiUrlOverride);
  if (apiBase === null) return null;

  const targetExamId = (params.examId ?? params.courseSlug ?? '').trim();
  const normalizedName = normalizeStudentName(params.studentName ?? '');
  const isAnonymous = Boolean(params.anonymous) || normalizedName.length === 0;

  if (!targetExamId) {
    return null;
  }
  if (!params.anonymous && normalizedName.length === 0) {
    return null;
  }

  try {
    const response = await fetch(`${apiBase}/api/attempts/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        examId: targetExamId,
        ...(params.examKind ? { examKind: params.examKind } : {}),
        ...(params.courseSlug ? { courseSlug: params.courseSlug } : {}),
        ...(normalizedName ? { studentName: normalizedName } : {}),
        durationMinutes: params.durationMinutes,
        ...(isAnonymous ? { anonymous: true } : {}),
      }),
    });
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as {
      ok?: boolean;
      attemptToken?: unknown;
      token?: unknown;
    };
    const token =
      typeof payload.attemptToken === 'string' && payload.attemptToken.length > 0
        ? payload.attemptToken
        : typeof payload.token === 'string' && payload.token.length > 0
          ? payload.token
          : null;
    return token;
  } catch {
    return null;
  }
}

export interface SubmitLeaderboardScoreParams {
  examId?: string;
  examKind?: 'official' | 'custom';
  isOfficial?: boolean;
  examTitle?: string;
  courseSlug?: string | null;
  studentName?: string;
  serverAttemptToken?: string;
  answers?: Record<number, AnswerValue>;
  earnedMarks?: number;
  totalMarks?: number;
  percentage?: number;
  timeTakenSeconds: number;
  submittedAt: number;
  isRetryAttempt?: boolean;
  anonymous?: boolean;
  /** True for cloud-only exams whose grading key lives strictly on the server. */
  requireServerGrading?: boolean;
}

function buildOfficialDefsForLocalCourse(
  courseSlug: string,
  effectiveExamId: string,
  examTitle: string | undefined,
  totalMarks: number,
  examKind: 'official' | 'custom' | undefined,
): LeaderboardExamDefinition[] {
  const cachedDefs =
    memorySnapshotCache?.examDefinitions ??
    loadLocalLeaderboardMeta().examDefinitions ??
    [];
  const defaultDefs = getDefaultLeaderboardExamDefinitions();

  const byId = new Map<string, LeaderboardExamDefinition>();
  for (const def of defaultDefs) {
    byId.set(def.examId, def);
  }
  for (const def of cachedDefs) {
    byId.set(def.examId, def);
  }

  const existingDef = byId.get(effectiveExamId);
  if (!existingDef) {
    const course = OFFICIAL_LEADERBOARD_COURSES.find((c) => c.slug === courseSlug);
    byId.set(effectiveExamId, {
      examId: effectiveExamId,
      courseSlug,
      title: examTitle?.trim() || course?.courseName || effectiveExamId,
      subject: course?.subject || 'General',
      totalMarks: totalMarks > 0 ? totalMarks : (course?.totalMarks ?? 100),
      examKind: examKind ?? 'official',
      isOfficial: true,
    });
  } else if (totalMarks > 0 && existingDef.totalMarks !== totalMarks) {
    byId.set(effectiveExamId, {
      ...existingDef,
      totalMarks,
    });
  }

  return Array.from(byId.values());
}

function applyLocalLeaderboardFallback(params: {
  effectiveExamId: string;
  courseSlug: string | undefined;
  effectiveIsOfficial: boolean;
  examTitle: string | undefined;
  examKind: 'official' | 'custom' | undefined;
  normalizedName: string;
  studentKey: string;
  earnedMarks: number;
  totalMarks: number;
  percentage: number;
  timeTakenSeconds: number;
  submittedAt: number;
}): {
  updated: boolean;
  rank?: number;
  totalRanked: number;
  examRank?: number;
  examTotalRanked: number;
} {
  const entry: LeaderboardEntry = {
    courseSlug: params.courseSlug ?? params.effectiveExamId,
    examId: params.effectiveExamId,
    studentName: params.normalizedName,
    studentKey: params.studentKey,
    earnedMarks: params.earnedMarks,
    totalMarks: params.totalMarks,
    percentage: params.percentage,
    timeTakenSeconds: Math.max(0, Math.round(params.timeTakenSeconds)),
    submittedAt: params.submittedAt,
  };

  const localExamResult = upsertLocalExamLeaderboardEntry(
    params.effectiveExamId,
    entry,
  );
  const localExamRank = findStudentExamRank(
    localExamResult.data,
    params.effectiveExamId,
    params.studentKey,
  );

  let updated = localExamResult.updated;
  let activeRank: { rank?: number; totalRanked: number } = localExamRank;

  if (
    params.effectiveIsOfficial &&
    isOfficialLeaderboardCourse(params.courseSlug)
  ) {
    const courseSlug = params.courseSlug;
    const officialDefs = buildOfficialDefsForLocalCourse(
      courseSlug,
      params.effectiveExamId,
      params.examTitle,
      params.totalMarks,
      params.examKind,
    );

    const computedCourseRows = computeCourseLeaderboard(
      courseSlug,
      officialDefs,
      localExamResult.data,
    );

    const localCourseData = loadLocalLeaderboard();
    localCourseData[courseSlug] = computedCourseRows;
    saveLocalLeaderboard(localCourseData);
    activeRank = findStudentRank(localCourseData, courseSlug, params.studentKey);
    updated = localExamResult.updated;
  }

  return {
    updated,
    rank: activeRank.rank,
    totalRanked: activeRank.totalRanked,
    examRank: localExamRank.rank,
    examTotalRanked: localExamRank.totalRanked,
  };
}

export async function submitLeaderboardScore(
  params: SubmitLeaderboardScoreParams,
  apiUrlOverride?: string | null,
): Promise<LeaderboardSubmitOutcome> {
  const apiBase = resolveApiBaseUrl(apiUrlOverride);
  const normalizedName = normalizeStudentName(params.studentName ?? '');
  const courseSlug =
    typeof params.courseSlug === 'string' && params.courseSlug.trim().length > 0
      ? params.courseSlug.trim()
      : undefined;
  const effectiveExamId =
    (typeof params.examId === 'string' && params.examId.trim().length > 0
      ? params.examId.trim()
      : undefined) ??
    (isOfficialLeaderboardCourse(courseSlug) ? courseSlug : undefined);
  const effectiveIsOfficial =
    params.isOfficial !== undefined
      ? params.isOfficial && isOfficialLeaderboardCourse(courseSlug)
      : isOfficialLeaderboardCourse(courseSlug);

  const earnedMarks = params.earnedMarks ?? 0;
  const totalMarks = params.totalMarks ?? 0;
  const percentage = params.percentage ?? 0;

  const course = isOfficialLeaderboardCourse(courseSlug)
    ? OFFICIAL_LEADERBOARD_COURSES.find((c) => c.slug === courseSlug)
    : undefined;
  const targetLabel = effectiveIsOfficial
    ? (course?.shortLabel ?? 'this course')
    : (params.examTitle?.trim() || 'this exam');

  const mustCallServer =
    Boolean(params.requireServerGrading) &&
    apiBase !== null &&
    Boolean(params.serverAttemptToken);

  if (
    !mustCallServer &&
    (params.isRetryAttempt || !effectiveExamId || normalizedName.length === 0)
  ) {
    if (params.requireServerGrading) {
      return {
        status: 'error',
        mode: apiBase !== null ? 'online' : 'local',
        message:
          'Unable to submit this cloud exam for server grading right now. Please retry when online.',
      };
    }
    return {
      status: 'ineligible',
      mode: apiBase !== null ? 'online' : 'local',
      message: '',
    };
  }

  if (!mustCallServer && percentage < LEADERBOARD_MIN_PERCENTAGE) {
    return {
      status: 'below-threshold',
      mode: apiBase !== null ? 'online' : 'local',
      examId: effectiveExamId,
      courseSlug: courseSlug ?? null,
      isOfficial: effectiveIsOfficial,
      message: `Score at least ${LEADERBOARD_MIN_PERCENTAGE}% of total allocated marks to qualify for the ${targetLabel} Leaderboard.`,
    };
  }

  const studentKey = normalizedName ? toStudentKey(normalizedName) : '';

  // 1. Offline mode (no cloud API configured)
  if (apiBase === null) {
    if (params.requireServerGrading) {
      return {
        status: 'error',
        mode: 'local',
        message: 'Cloud grading is unavailable while offline.',
      };
    }
    const localRes = applyLocalLeaderboardFallback({
      effectiveExamId: effectiveExamId!,
      courseSlug,
      effectiveIsOfficial,
      examTitle: params.examTitle,
      examKind: params.examKind,
      normalizedName,
      studentKey,
      earnedMarks,
      totalMarks,
      percentage,
      timeTakenSeconds: params.timeTakenSeconds,
      submittedAt: params.submittedAt,
    });
    return {
      status: 'local-only',
      mode: 'local',
      rank: localRes.rank,
      totalRanked: localRes.totalRanked,
      examId: effectiveExamId,
      courseSlug: courseSlug ?? null,
      isOfficial: effectiveIsOfficial,
      examRank: localRes.examRank,
      examTotalRanked: localRes.examTotalRanked,
      message: localRes.updated
        ? `${targetLabel} Leaderboard updated locally for ${normalizedName}${localRes.rank ? ` (#${localRes.rank} of ${localRes.totalRanked})` : ''}.`
        : `${targetLabel} score qualified (33%+); kept your higher personal best locally${localRes.rank ? ` (#${localRes.rank} of ${localRes.totalRanked})` : ''}.`,
    };
  }

  // 2. Online mode without server attempt token
  if (!params.serverAttemptToken) {
    if (params.requireServerGrading) {
      return {
        status: 'error',
        mode: 'online',
        message:
          'Could not establish a verified attempt session for server grading. Please retry.',
      };
    }
    const localRes = applyLocalLeaderboardFallback({
      effectiveExamId: effectiveExamId!,
      courseSlug,
      effectiveIsOfficial,
      examTitle: params.examTitle,
      examKind: params.examKind,
      normalizedName,
      studentKey,
      earnedMarks,
      totalMarks,
      percentage,
      timeTakenSeconds: params.timeTakenSeconds,
      submittedAt: params.submittedAt,
    });
    return {
      status: 'local-only',
      mode: 'local',
      rank: localRes.rank,
      totalRanked: localRes.totalRanked,
      examId: effectiveExamId,
      courseSlug: courseSlug ?? null,
      isOfficial: effectiveIsOfficial,
      examRank: localRes.examRank,
      examTotalRanked: localRes.examTotalRanked,
      message: `${targetLabel} score saved on this device (start a fresh attempt while online to submit verified rankings).`,
    };
  }

  // 3. Online server-graded submission (NEVER mutate local leaderboard cache before server confirms!)
  try {
    const response = await fetch(`${apiBase}/api/attempts/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        attemptToken: params.serverAttemptToken,
        answers: params.answers ?? {},
        ...(params.isRetryAttempt ? { isRetryAttempt: true } : {}),
      }),
    });
    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errPayload = (await response.json()) as { error?: unknown };
        if (
          typeof errPayload?.error === 'string' &&
          errPayload.error.trim().length > 0
        ) {
          detail = errPayload.error.trim();
        }
      } catch {
        // Keep HTTP status detail
      }
      throw new Error(detail);
    }

    const payload = (await response.json()) as {
      ok?: boolean;
      status?: string;
      message?: string;
      examId?: string;
      courseSlug?: string | null;
      isOfficial?: boolean;
      earnedMarks?: unknown;
      totalMarks?: unknown;
      percentage?: unknown;
      reviewExam?: unknown;
      courseDefinitions?: unknown;
      examDefinitions?: unknown;
      courses?: unknown;
      exams?: unknown;
    };

    const resolvedIsOfficial =
      typeof payload.isOfficial === 'boolean'
        ? payload.isOfficial
        : effectiveIsOfficial;
    const resolvedCourseSlug =
      payload.courseSlug !== undefined ? payload.courseSlug : (courseSlug ?? null);
    const resolvedExamId =
      typeof payload.examId === 'string' && payload.examId.trim().length > 0
        ? payload.examId.trim()
        : effectiveExamId;

    const serverEarnedMarks =
      typeof payload.earnedMarks === 'number' &&
      Number.isFinite(payload.earnedMarks)
        ? payload.earnedMarks
        : undefined;
    const serverTotalMarks =
      typeof payload.totalMarks === 'number' &&
      Number.isFinite(payload.totalMarks)
        ? payload.totalMarks
        : undefined;
    const serverPercentage =
      typeof payload.percentage === 'number' &&
      Number.isFinite(payload.percentage)
        ? payload.percentage
        : undefined;

    let reviewExam: Exam | undefined;
    if (payload.reviewExam !== undefined) {
      const validatedReview = validateExamData(payload.reviewExam);
      if (validatedReview.ok) {
        reviewExam = validatedReview.exam;
      }
    }

    const gradingMeta = {
      ...(serverEarnedMarks !== undefined ? { earnedMarks: serverEarnedMarks } : {}),
      ...(serverTotalMarks !== undefined ? { totalMarks: serverTotalMarks } : {}),
      ...(serverPercentage !== undefined ? { percentage: serverPercentage } : {}),
      ...(reviewExam ? { reviewExam } : {}),
    };

    if (payload.status === 'below-threshold') {
      return {
        status: 'below-threshold',
        mode: 'online',
        examId: resolvedExamId,
        courseSlug: resolvedCourseSlug,
        isOfficial: resolvedIsOfficial,
        message: `Score at least ${LEADERBOARD_MIN_PERCENTAGE}% of total allocated marks to qualify for the ${targetLabel} Leaderboard.`,
        ...gradingMeta,
      };
    }

    if (payload.status === 'ineligible') {
      return {
        status: 'ineligible',
        mode: 'online',
        examId: resolvedExamId,
        courseSlug: resolvedCourseSlug,
        isOfficial: resolvedIsOfficial,
        message:
          typeof payload.message === 'string' ? payload.message : '',
        ...gradingMeta,
      };
    }

    const courseDefinitions = parseCourseDefinitions(payload);
    const examDefinitions = parseExamDefinitions(payload);
    const hasCourses =
      typeof payload.courses === 'object' && payload.courses !== null;
    const hasExams =
      typeof payload.exams === 'object' && payload.exams !== null;

    const normalizedCourses = hasCourses
      ? normalizeLeaderboardPayload(
          payload,
          courseDefinitions ?? OFFICIAL_LEADERBOARD_COURSES,
        )
      : loadLocalLeaderboard();
    const normalizedExams = hasExams
      ? normalizeExamLeaderboardsPayload(payload)
      : loadLocalExamLeaderboards();

    if (hasCourses || hasExams || courseDefinitions || examDefinitions) {
      updateSnapshotCaches({
        data: normalizedCourses,
        exams: normalizedExams,
        courseDefinitions,
        examDefinitions,
        mode: 'online',
      });
    }

    const onlineExamRank =
      resolvedExamId && studentKey
        ? findStudentExamRank(normalizedExams, resolvedExamId, studentKey)
        : { rank: undefined, totalRanked: 0 };
    const onlineCourseRank =
      resolvedIsOfficial &&
      isOfficialLeaderboardCourse(resolvedCourseSlug ?? undefined) &&
      studentKey
        ? findStudentRank(
            normalizedCourses,
            resolvedCourseSlug as string,
            studentKey,
          )
        : onlineExamRank;

    if (payload.status === 'kept-better') {
      return {
        status: 'kept-better',
        mode: 'online',
        rank: onlineCourseRank.rank,
        totalRanked: onlineCourseRank.totalRanked,
        examId: resolvedExamId,
        courseSlug: resolvedCourseSlug,
        isOfficial: resolvedIsOfficial,
        examRank: onlineExamRank.rank,
        examTotalRanked: onlineExamRank.totalRanked,
        message: `Your ${targetLabel} score qualified (33%+); kept your higher personal best${onlineCourseRank.rank ? ` (#${onlineCourseRank.rank} of ${onlineCourseRank.totalRanked})` : ' on the Leaderboard'}.`,
        ...gradingMeta,
      };
    }

    return {
      status: 'updated',
      mode: 'online',
      rank: onlineCourseRank.rank,
      totalRanked: onlineCourseRank.totalRanked,
      examId: resolvedExamId,
      courseSlug: resolvedCourseSlug,
      isOfficial: resolvedIsOfficial,
      examRank: onlineExamRank.rank,
      examTotalRanked: onlineExamRank.totalRanked,
      message: `${targetLabel} Leaderboard updated for ${normalizedName}${onlineCourseRank.rank ? ` — Ranked #${onlineCourseRank.rank} of ${onlineCourseRank.totalRanked}!` : '!'}`,
      ...gradingMeta,
    };
  } catch (error) {
    if (params.requireServerGrading) {
      const detail = error instanceof Error ? error.message : String(error);
      return {
        status: 'error',
        mode: 'online',
        message: `Server grading failed (${detail}). Please check your connection and try submitting again.`,
      };
    }

    const localRes = applyLocalLeaderboardFallback({
      effectiveExamId: effectiveExamId!,
      courseSlug,
      effectiveIsOfficial,
      examTitle: params.examTitle,
      examKind: params.examKind,
      normalizedName,
      studentKey,
      earnedMarks,
      totalMarks,
      percentage,
      timeTakenSeconds: params.timeTakenSeconds,
      submittedAt: params.submittedAt,
    });

    return {
      status: 'local-only',
      mode: 'local',
      rank: localRes.rank,
      totalRanked: localRes.totalRanked,
      examId: effectiveExamId,
      courseSlug: courseSlug ?? null,
      isOfficial: effectiveIsOfficial,
      examRank: localRes.examRank,
      examTotalRanked: localRes.examTotalRanked,
      message: `${targetLabel} personal best saved on this device (live sync unavailable right now).`,
    };
  }
}
