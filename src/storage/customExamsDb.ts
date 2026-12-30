import { CLOUDFLARE_API_BASE_URL } from '../config/api';
import { inferCourseSlugFromSubject } from '../config/leaderboard';
import {
  stripAnswerSecrets,
  validateAttemptExamData,
  validateExamData,
} from '../domain/parser';
import { clampExamDurationMinutes } from '../domain/timer';
import type {
  AttemptExam,
  CustomExamSummary,
  Exam,
  ExamKeyStatus,
  SavedCustomExam,
} from '../domain/types';
import { getPrimarySubject } from '../utils/subjects';
import { normalizeStudentName } from './leaderboard';
import {
  CUSTOM_EXAMS_STORE_NAME,
  formatError,
  openAppDb,
  requestToPromise,
  waitForTransaction,
} from './indexedDb';

export { CUSTOM_EXAMS_STORE_NAME };

export const OFFICIAL_OVERRIDES_STORAGE_KEY =
  'ca_exam_engine_official_overrides_v1';

export interface OfficialExamOverride {
  slug: string;
  courseSlug?: string;
  title: string;
  totalMarks?: number;
  durationMinutes?: number;
}

export interface CustomExamListResult {
  exams: SavedCustomExam[];
  available: boolean;
  source?: 'cloud' | 'local';
  officialOverrides: Record<string, OfficialExamOverride>;
  error?: string;
}

export type ListCustomExamsResult = CustomExamListResult;

export interface CustomExamMutationResult {
  ok: boolean;
  available: boolean;
  savedEntry?: SavedCustomExam;
  savedLocally?: boolean;
  cloudWarning?: string;
  error?: string;
}

export type FetchCloudExamAttemptResult =
  | {
      ok: true;
      exam: AttemptExam;
      addedAt?: number;
      addedBy?: string;
      courseSlug?: string | null;
      isOfficial?: boolean;
    }
  | { ok: false; error: string };

function round4(value: number): number {
  const factor = 10_000;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function buildCustomExamSummaryFromExam(exam: Exam): CustomExamSummary {
  const subjects: Record<string, number> = {};
  let totalMarks = 0;
  for (const question of exam.questions) {
    const subj = question.subject?.trim() || 'General';
    subjects[subj] = (subjects[subj] ?? 0) + 1;
    totalMarks += Number.isFinite(question.marks) ? question.marks : 0;
  }

  const subject = getPrimarySubject(exam);
  if (Object.keys(subjects).length === 0) {
    subjects[subject] = exam.questions.length;
  }

  return {
    examTitle: exam.examTitle,
    subject,
    subjects,
    questionCount: exam.questions.length,
    totalMarks: round4(totalMarks),
    durationMinutes: clampExamDurationMinutes(exam.durationMinutes),
    ...(exam.passPercentage !== undefined
      ? { passPercentage: exam.passPercentage }
      : {}),
    ...(exam.keyStatus !== undefined ? { keyStatus: exam.keyStatus } : {}),
  };
}

export function getSavedCustomExamSummary(
  entry: SavedCustomExam,
): CustomExamSummary {
  if (entry.summary) {
    return entry.summary;
  }
  if (entry.exam) {
    return buildCustomExamSummaryFromExam(entry.exam);
  }
  return {
    examTitle: entry.id,
    subject: 'General',
    subjects: { General: 0 },
    questionCount: 0,
    totalMarks: 0,
    durationMinutes: 60,
  };
}

function normalizeApiBase(apiBaseUrlOverride?: string | null): string | null {
  const raw =
    apiBaseUrlOverride === undefined
      ? CLOUDFLARE_API_BASE_URL
      : apiBaseUrlOverride;
  if (raw === null) return null;
  return raw.trim().replace(/\/+$/, '');
}

function sortNewestFirst(exams: SavedCustomExam[]): SavedCustomExam[] {
  return [...exams].sort((a, b) => {
    if (b.addedAt !== a.addedAt) {
      return b.addedAt - a.addedAt;
    }
    return b.id.localeCompare(a.id);
  });
}

function sanitizeSubjectsMap(
  rawSubjects: unknown,
  fallbackSubject: string,
  fallbackQuestionCount: number,
): Record<string, number> {
  const subjects: Record<string, number> = {};
  if (
    typeof rawSubjects === 'object' &&
    rawSubjects !== null &&
    !Array.isArray(rawSubjects)
  ) {
    for (const [key, value] of Object.entries(
      rawSubjects as Record<string, unknown>,
    )) {
      const trimmedKey = key.trim();
      const count = Number(value);
      if (trimmedKey && Number.isFinite(count) && count >= 0) {
        subjects[trimmedKey] = Math.round(count);
      }
    }
  }
  if (Object.keys(subjects).length === 0) {
    subjects[fallbackSubject] = Math.max(0, Math.round(fallbackQuestionCount));
  }
  return subjects;
}

function parseRemoteSummary(obj: Record<string, unknown>): CustomExamSummary | null {
  const source =
    typeof obj.summary === 'object' &&
    obj.summary !== null &&
    !Array.isArray(obj.summary)
      ? (obj.summary as Record<string, unknown>)
      : obj;

  const examTitle =
    typeof source.examTitle === 'string' && source.examTitle.trim().length > 0
      ? source.examTitle.trim()
      : typeof source.title === 'string' && source.title.trim().length > 0
        ? source.title.trim()
        : '';
  if (!examTitle) return null;

  const subject =
    typeof source.subject === 'string' && source.subject.trim().length > 0
      ? source.subject.trim()
      : 'General';

  const rawQuestionCount = Number(source.questionCount);
  const questionCount =
    Number.isFinite(rawQuestionCount) && rawQuestionCount >= 0
      ? Math.round(rawQuestionCount)
      : 0;

  const rawTotalMarks = Number(source.totalMarks);
  const totalMarks =
    Number.isFinite(rawTotalMarks) && rawTotalMarks >= 0
      ? round4(rawTotalMarks)
      : 0;

  const rawDuration = Number(source.durationMinutes);
  const durationMinutes =
    Number.isFinite(rawDuration) && rawDuration > 0
      ? clampExamDurationMinutes(rawDuration)
      : 60;

  const rawPass =
    source.passPercentage !== undefined ? Number(source.passPercentage) : NaN;
  const passPercentage =
    Number.isFinite(rawPass) && rawPass >= 0 && rawPass <= 100
      ? rawPass
      : undefined;

  const keyStatus: ExamKeyStatus | undefined =
    source.keyStatus === 'official' || source.keyStatus === 'unofficial-ai'
      ? source.keyStatus
      : undefined;

  const subjects = sanitizeSubjectsMap(source.subjects, subject, questionCount);

  return {
    examTitle,
    subject,
    subjects,
    questionCount,
    totalMarks,
    durationMinutes,
    ...(passPercentage !== undefined ? { passPercentage } : {}),
    ...(keyStatus !== undefined ? { keyStatus } : {}),
  };
}

function normalizeStoredEntry(item: SavedCustomExam): SavedCustomExam {
  const summary = getSavedCustomExamSummary(item);
  return {
    ...item,
    summary,
    ...(item.source ? {} : { source: 'local' as const }),
    ...(item.courseSlug !== undefined
      ? {}
      : {
          courseSlug: inferCourseSlugFromSubject(summary.subject),
        }),
  };
}

async function listLocalCustomExams(
  officialOverrides: Record<string, OfficialExamOverride> = {},
): Promise<CustomExamListResult> {
  try {
    const db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readonly');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    const raw = (await requestToPromise(store.getAll())) as SavedCustomExam[];
    await waitForTransaction(tx);
    const normalized = raw.map(normalizeStoredEntry);
    return {
      exams: sortNewestFirst(normalized),
      available: true,
      source: 'local',
      officialOverrides,
    };
  } catch (error) {
    return {
      exams: [],
      available: false,
      source: 'local',
      officialOverrides,
      error: formatError(error),
    };
  }
}

export async function getLocalCustomExamById(
  id: string,
): Promise<SavedCustomExam | null> {
  try {
    const db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readonly');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    const raw = (await requestToPromise(store.get(id))) as
      | SavedCustomExam
      | undefined;
    await waitForTransaction(tx);
    return raw ? normalizeStoredEntry(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Syncs fetched cloud custom exam summaries into IndexedDB in a single
 * readwrite transaction while NEVER wiping existing `source === 'local'` entries.
 * Returns preserved local-only entries not present in `cloudExams`.
 */
async function syncCloudExamsToLocalCache(
  cloudExams: SavedCustomExam[],
): Promise<SavedCustomExam[]> {
  try {
    const db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    const existing = (await requestToPromise(store.getAll())) as SavedCustomExam[];

    const cloudIds = new Set(cloudExams.map((entry) => entry.id));
    const preservedLocal: SavedCustomExam[] = [];

    for (const item of existing) {
      if (item.source === 'local') {
        if (!cloudIds.has(item.id)) {
          preservedLocal.push(normalizeStoredEntry(item));
        }
      } else if (!cloudIds.has(item.id)) {
        store.delete(item.id);
      }
    }

    for (const entry of cloudExams) {
      store.put(entry);
    }

    await waitForTransaction(tx);
    return preservedLocal;
  } catch {
    // Local cache sync is best-effort; Cloudflare D1 remains the source of truth
    return [];
  }
}

function parseRemoteCustomExams(raw: unknown): SavedCustomExam[] {
  if (typeof raw !== 'object' || raw === null) return [];
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.exams)) return [];

  const valid: SavedCustomExam[] = [];
  for (const item of record.exams) {
    if (typeof item !== 'object' || item === null) continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const addedAt = Number(obj.addedAt);
    const addedBy =
      typeof obj.addedBy === 'string' && obj.addedBy.trim().length > 0
        ? normalizeStudentName(obj.addedBy)
        : undefined;
    if (!id || !Number.isFinite(addedAt)) continue;

    // 1. Backward compatibility: full `exam` object if returned by legacy worker/mock
    if (obj.exam !== undefined) {
      const validation = validateExamData(obj.exam);
      if (!validation.ok) continue;
      const summary = buildCustomExamSummaryFromExam(validation.exam);
      const courseSlug =
        typeof obj.courseSlug === 'string' && obj.courseSlug.trim().length > 0
          ? obj.courseSlug.trim()
          : obj.courseSlug === null
            ? null
            : inferCourseSlugFromSubject(summary.subject);
      valid.push({
        id,
        addedAt,
        ...(addedBy ? { addedBy } : {}),
        source: 'cloud',
        courseSlug,
        isOfficial: Boolean(obj.isOfficial),
        summary,
        exam: validation.exam,
      });
      continue;
    }

    // 2. Hardened summary-only cloud list item (zero answer keys or question arrays)
    const summary = parseRemoteSummary(obj);
    if (!summary) continue;

    const courseSlug =
      typeof obj.courseSlug === 'string' && obj.courseSlug.trim().length > 0
        ? obj.courseSlug.trim()
        : obj.courseSlug === null
          ? null
          : inferCourseSlugFromSubject(summary.subject);

    valid.push({
      id,
      addedAt,
      ...(addedBy ? { addedBy } : {}),
      source: 'cloud',
      courseSlug,
      isOfficial: Boolean(obj.isOfficial),
      summary,
    });
  }

  return sortNewestFirst(valid);
}

function sanitizeOfficialExamOverride(
  item: unknown,
  fallbackSlug?: string,
): OfficialExamOverride | null {
  if (typeof item !== 'object' || item === null) return null;
  const obj = item as Record<string, unknown>;
  const slug =
    typeof obj.slug === 'string' && obj.slug.trim().length > 0
      ? obj.slug.trim()
      : (fallbackSlug?.trim() ?? '');
  const title =
    typeof obj.title === 'string' && obj.title.trim().length > 0
      ? obj.title.trim()
      : typeof obj.examTitle === 'string' && obj.examTitle.trim().length > 0
        ? obj.examTitle.trim()
        : '';
  if (!slug || !title) return null;

  const courseSlug =
    typeof obj.courseSlug === 'string' && obj.courseSlug.trim().length > 0
      ? obj.courseSlug.trim()
      : undefined;

  const rawDuration =
    typeof obj.durationMinutes === 'number' ||
    (typeof obj.durationMinutes === 'string' &&
      obj.durationMinutes.trim() !== '')
      ? Number(obj.durationMinutes)
      : NaN;
  const durationMinutes =
    Number.isFinite(rawDuration) && rawDuration > 0
      ? clampExamDurationMinutes(rawDuration)
      : undefined;

  const rawTotalMarks =
    typeof obj.totalMarks === 'number' ||
    (typeof obj.totalMarks === 'string' && obj.totalMarks.trim() !== '')
      ? Number(obj.totalMarks)
      : NaN;
  const totalMarks =
    Number.isFinite(rawTotalMarks) && rawTotalMarks > 0
      ? rawTotalMarks
      : undefined;

  return {
    slug,
    ...(courseSlug ? { courseSlug } : {}),
    title,
    ...(totalMarks !== undefined ? { totalMarks } : {}),
    ...(durationMinutes !== undefined ? { durationMinutes } : {}),
  };
}

function parseOfficialExamOverrides(
  raw: unknown,
): { hasField: boolean; overrides: Record<string, OfficialExamOverride> } {
  if (typeof raw !== 'object' || raw === null) {
    return { hasField: false, overrides: {} };
  }
  const record = raw as Record<string, unknown>;
  const overrides: Record<string, OfficialExamOverride> = {};
  let hasField = false;

  if (Array.isArray(record.officialExams)) {
    hasField = true;
    for (const item of record.officialExams) {
      const clean = sanitizeOfficialExamOverride(item);
      if (clean) {
        overrides[clean.slug] = clean;
      }
    }
  }

  if (
    typeof record.officialExamOverrides === 'object' &&
    record.officialExamOverrides !== null &&
    !Array.isArray(record.officialExamOverrides)
  ) {
    hasField = true;
    for (const [slug, value] of Object.entries(
      record.officialExamOverrides as Record<string, unknown>,
    )) {
      const clean = sanitizeOfficialExamOverride(value, slug);
      if (clean) {
        overrides[clean.slug] = clean;
      }
    }
  }

  return { hasField, overrides };
}

export function loadCachedOfficialExamOverrides(): Record<
  string,
  OfficialExamOverride
> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(OFFICIAL_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    const overrides: Record<string, OfficialExamOverride> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const clean = sanitizeOfficialExamOverride(value, key);
      if (clean && clean.slug === key) {
        overrides[clean.slug] = clean;
      }
    }
    return overrides;
  } catch {
    return {};
  }
}

function saveCachedOfficialExamOverrides(
  overrides: Record<string, OfficialExamOverride>,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      OFFICIAL_OVERRIDES_STORAGE_KEY,
      JSON.stringify(overrides),
    );
  } catch {
    // Best-effort localStorage cache
  }
}

export async function listCustomExams(
  apiBaseUrlOverride?: string | null,
): Promise<CustomExamListResult> {
  const apiBase = normalizeApiBase(apiBaseUrlOverride);
  if (apiBase !== null) {
    try {
      const response = await fetch(`${apiBase}/api/exams?_t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload: unknown = await response.json();
      const cloudExams = parseRemoteCustomExams(payload);
      const parsedOfficial = parseOfficialExamOverrides(payload);
      if (parsedOfficial.hasField) {
        saveCachedOfficialExamOverrides(parsedOfficial.overrides);
      }
      const preservedLocal = await syncCloudExamsToLocalCache(cloudExams);
      return {
        exams: sortNewestFirst([...cloudExams, ...preservedLocal]),
        available: true,
        source: 'cloud',
        officialOverrides: parsedOfficial.overrides,
      };
    } catch {
      // Fall back to local IndexedDB cache + cached official overrides if offline
      return listLocalCustomExams(loadCachedOfficialExamOverrides());
    }
  }

  return listLocalCustomExams({});
}

export async function fetchCloudExamAttempt(
  id: string,
  apiBaseUrlOverride?: string | null,
): Promise<FetchCloudExamAttemptResult> {
  const apiBase = normalizeApiBase(apiBaseUrlOverride);
  if (apiBase === null) {
    return { ok: false, error: 'Cloud exam API is unavailable in offline mode.' };
  }
  const trimmedId = id.trim();
  if (!trimmedId) {
    return { ok: false, error: 'Missing exam id.' };
  }

  try {
    const response = await fetch(
      `${apiBase}/api/exams/${encodeURIComponent(trimmedId)}`,
      {
        method: 'GET',
        cache: 'no-store',
      },
    );
    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errBody = (await response.json()) as { error?: unknown };
        if (typeof errBody?.error === 'string' && errBody.error.trim().length > 0) {
          detail = errBody.error.trim();
        }
      } catch {
        // Keep HTTP status fallback
      }
      return { ok: false, error: detail };
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const rawExam = payload.exam;
    let validatedExam: AttemptExam | null = null;
    const attemptValidation = validateAttemptExamData(rawExam);
    if (attemptValidation.ok) {
      validatedExam = attemptValidation.exam;
    } else {
      const fullValidation = validateExamData(rawExam);
      if (fullValidation.ok) {
        validatedExam = stripAnswerSecrets(fullValidation.exam);
      } else {
        return {
          ok: false,
          error: `Invalid exam payload from server (${attemptValidation.issues[0]?.message ?? 'schema mismatch'}).`,
        };
      }
    }

    const addedAt =
      typeof payload.addedAt === 'number' && Number.isFinite(payload.addedAt)
        ? payload.addedAt
        : undefined;
    const addedBy =
      typeof payload.addedBy === 'string' && payload.addedBy.trim().length > 0
        ? normalizeStudentName(payload.addedBy)
        : undefined;
    const courseSlug =
      typeof payload.courseSlug === 'string' && payload.courseSlug.trim().length > 0
        ? payload.courseSlug.trim()
        : payload.courseSlug === null
          ? null
          : undefined;
    const isOfficial =
      typeof payload.isOfficial === 'boolean' ? payload.isOfficial : undefined;

    return {
      ok: true,
      exam: validatedExam,
      ...(addedAt !== undefined ? { addedAt } : {}),
      ...(addedBy !== undefined ? { addedBy } : {}),
      ...(courseSlug !== undefined ? { courseSlug } : {}),
      ...(isOfficial !== undefined ? { isOfficial } : {}),
    };
  } catch (error) {
    return {
      ok: false,
      error: `Unable to load cloud exam (${formatError(error)}).`,
    };
  }
}

export async function saveCustomExam(
  entry: SavedCustomExam,
  apiBaseUrlOverride?: string | null,
): Promise<CustomExamMutationResult> {
  if (!entry.exam) {
    return {
      ok: false,
      available: false,
      error: 'Missing exam payload to save.',
    };
  }

  const apiBase = normalizeApiBase(apiBaseUrlOverride);
  const addedBy = normalizeStudentName(entry.addedBy ?? '');
  const computedSummary = buildCustomExamSummaryFromExam(entry.exam);
  const inferredCourseSlug =
    entry.courseSlug !== undefined
      ? entry.courseSlug
      : inferCourseSlugFromSubject(computedSummary.subject);

  // NEVER stamp source: 'cloud' before POST /api/exams succeeds!
  let entryWithMeta: SavedCustomExam = {
    ...entry,
    ...(addedBy ? { addedBy } : {}),
    source: 'local',
    courseSlug: inferredCourseSlug,
    isOfficial: Boolean(entry.isOfficial),
    summary: computedSummary,
  };

  let cloudOk = false;
  let cloudError: string | undefined;
  if (apiBase !== null) {
    try {
      const response = await fetch(`${apiBase}/api/exams`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: entry.id,
          addedAt: entry.addedAt,
          addedBy: addedBy || 'Anonymous',
          exam: entry.exam,
        }),
      });
      if (!response.ok) {
        let serverDetail = `HTTP ${response.status}`;
        try {
          const errJson = (await response.json()) as { error?: unknown };
          if (typeof errJson?.error === 'string' && errJson.error.trim().length > 0) {
            serverDetail = errJson.error.trim();
          }
        } catch {
          // Keep HTTP status detail
        }
        throw new Error(serverDetail);
      }
      const payload = (await response.json()) as Record<string, unknown>;
      const canonicalId =
        typeof payload.id === 'string' && payload.id.trim().length > 0
          ? payload.id.trim()
          : entryWithMeta.id;
      const canonicalAddedAt =
        typeof payload.addedAt === 'number' && Number.isFinite(payload.addedAt)
          ? payload.addedAt
          : entryWithMeta.addedAt;
      const canonicalCourseSlug =
        typeof payload.courseSlug === 'string' && payload.courseSlug.trim().length > 0
          ? payload.courseSlug.trim()
          : payload.courseSlug === null
            ? null
            : entryWithMeta.courseSlug;
      const serverSummary = parseRemoteSummary(payload) ?? computedSummary;

      entryWithMeta = {
        ...entryWithMeta,
        id: canonicalId,
        addedAt: canonicalAddedAt,
        source: 'cloud',
        courseSlug: canonicalCourseSlug,
        isOfficial:
          typeof payload.isOfficial === 'boolean'
            ? payload.isOfficial
            : entryWithMeta.isOfficial,
        summary: serverSummary,
      };
      cloudOk = true;
    } catch (error) {
      cloudError = formatError(error);
    }
  }

  // For confirmed cloud exams, store summary-only in IndexedDB (no answer keys cached locally);
  // for local exams (offline or POST fallback), persist full exam + summary in IndexedDB.
  const recordForIndexedDb: SavedCustomExam = cloudOk
    ? {
        id: entryWithMeta.id,
        addedAt: entryWithMeta.addedAt,
        ...(entryWithMeta.addedBy ? { addedBy: entryWithMeta.addedBy } : {}),
        source: 'cloud',
        courseSlug: entryWithMeta.courseSlug,
        isOfficial: entryWithMeta.isOfficial,
        summary: entryWithMeta.summary,
      }
    : entryWithMeta;

  let localOk = false;
  let localError: string | undefined;
  try {
    const db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    store.put(recordForIndexedDb);
    await waitForTransaction(tx);
    localOk = true;
  } catch (error) {
    localError = formatError(error);
  }

  if (cloudOk) {
    return {
      ok: true,
      available: true,
      savedEntry: recordForIndexedDb,
    };
  }

  if (localOk) {
    return {
      ok: true,
      available: true,
      savedEntry: entryWithMeta,
      savedLocally: true,
      ...(cloudError ? { cloudWarning: cloudError } : {}),
    };
  }

  return {
    ok: false,
    available: false,
    error: cloudError ?? localError ?? 'Unable to save Custom Exam.',
  };
}

/**
 * Deletes a local-only IndexedDB custom exam entry (shared Cloudflare D1 exams
 * cannot be deleted publicly from the browser; repository owners moderate via D1).
 */
export async function deleteCustomExam(
  id: string,
  apiBaseUrlOverride?: string | null,
): Promise<CustomExamMutationResult> {
  const apiBase = normalizeApiBase(apiBaseUrlOverride);

  if (apiBase !== null) {
    // Allow deleting local-only fallback entries (source === 'local'),
    // but always block deletion of cloud-hosted shared exams.
    try {
      const existing = await getLocalCustomExamById(id);
      if (!existing || existing.source !== 'local') {
        return {
          ok: false,
          available: true,
          error: 'Shared exams stored on Cloudflare cannot be deleted publicly.',
        };
      }
    } catch {
      return {
        ok: false,
        available: true,
        error: 'Shared exams stored on Cloudflare cannot be deleted publicly.',
      };
    }
  }

  try {
    const db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    store.delete(id);
    await waitForTransaction(tx);
    return {
      ok: true,
      available: true,
    };
  } catch (error) {
    return {
      ok: false,
      available: false,
      error: formatError(error),
    };
  }
}

export async function clearCustomExams(): Promise<CustomExamMutationResult> {
  try {
    const db = await openAppDb();
    const tx = db.transaction(CUSTOM_EXAMS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(CUSTOM_EXAMS_STORE_NAME);
    store.clear();
    await waitForTransaction(tx);
    return {
      ok: true,
      available: true,
    };
  } catch (error) {
    return {
      ok: false,
      available: false,
      error: formatError(error),
    };
  }
}
