import {
  stripAnswerSecrets,
  validateAttemptExamData,
  validateExamData,
} from '../domain/parser';
import type {
  ActiveAttempt,
  AnswerValue,
  AttemptExam,
  Exam,
  ExamOverrides,
  HistoryEntry,
  ProFormaRowAnswer,
  SubPartAnswer,
} from '../domain/types';

/** Legacy monolithic key — migrated and cleared automatically on load/save/clear. */
export const ACTIVE_ATTEMPT_STORAGE_KEY = 'ca-exam-engine:active-attempt:v1';
/** Split exam key — written ONCE on attempt start with strictly secret-stripped AttemptExam. */
export const ACTIVE_ATTEMPT_EXAM_STORAGE_KEY = 'ca-exam-engine:active-attempt-exam:v1';
/** Split progress key — small JSON written on each answer/flag/navigation change. */
export const ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY =
  'ca-exam-engine:active-attempt-progress:v1';
export const ACTIVE_RESULT_STORAGE_KEY = 'ca-exam-engine:active-result:v1';

export type ActiveAttemptProgress = Omit<ActiveAttempt, 'exam'>;

interface StoredAttemptExamPayload {
  attemptId: string;
  exam: AttemptExam;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOptionalNullableNonNegInt(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'number' && Number.isInteger(value) && value >= 0)
  );
}

function isValidBlankMap(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return Object.values(value).every(
    (entry) =>
      entry === null ||
      (typeof entry === 'number' && Number.isInteger(entry) && entry >= 0),
  );
}

function isValidSubPartAnswer(value: unknown): value is SubPartAnswer {
  if (!isRecord(value)) return false;
  if (value.kind === 'single-choice') {
    return isOptionalNullableNonNegInt(value.selectedIndex);
  }
  if (value.kind === 'select-blank') {
    return isValidBlankMap(value.blanks);
  }
  if (value.kind === 'numeric') {
    return typeof value.raw === 'string';
  }
  return false;
}

function isValidProFormaRowAnswer(value: unknown): value is ProFormaRowAnswer {
  if (!isRecord(value)) return false;
  if (
    value.kind === 'numeric' ||
    value.kind === 'subtotal' ||
    value.kind === 'total'
  ) {
    return typeof value.raw === 'string';
  }
  if (value.kind === 'dropdown') {
    return isOptionalNullableNonNegInt(value.selectedIndex);
  }
  if (value.kind === 'dropdown-numeric') {
    return (
      isOptionalNullableNonNegInt(value.selectedIndex) && typeof value.raw === 'string'
    );
  }
  return false;
}

function isValidAnswerValue(value: unknown): value is AnswerValue {
  if (!isRecord(value)) return false;
  switch (value.kind) {
    case 'single-choice':
      return isOptionalNullableNonNegInt(value.selectedIndex);
    case 'multiple-response':
      return (
        Array.isArray(value.selectedIndices) &&
        value.selectedIndices.every(
          (idx) => typeof idx === 'number' && Number.isInteger(idx) && idx >= 0,
        )
      );
    case 'select-blank':
      return isValidBlankMap(value.blanks);
    case 'numeric':
      return typeof value.raw === 'string';
    case 'multi-part':
      return (
        isRecord(value.parts) &&
        Object.values(value.parts).every((part) => isValidSubPartAnswer(part))
      );
    case 'scenario':
      return (
        isRecord(value.rows) &&
        Object.values(value.rows).every((row) => isValidProFormaRowAnswer(row))
      );
    default:
      return false;
  }
}

function isValidAnswersMap(value: unknown): value is Record<number, AnswerValue> {
  if (!isRecord(value)) return false;
  for (const [key, answer] of Object.entries(value)) {
    if (!/^-?\d+$/.test(key)) return false;
    if (!isValidAnswerValue(answer)) return false;
  }
  return true;
}

function isValidExamOverrides(value: unknown): value is ExamOverrides {
  if (!isRecord(value)) return false;
  if (
    typeof value.durationMinutes !== 'number' ||
    !Number.isFinite(value.durationMinutes) ||
    value.durationMinutes <= 0
  ) {
    return false;
  }
  if (
    value.passPercentage !== undefined &&
    (typeof value.passPercentage !== 'number' ||
      !Number.isFinite(value.passPercentage) ||
      value.passPercentage < 0 ||
      value.passPercentage > 100)
  ) {
    return false;
  }
  return true;
}

function isValidFlaggedIds(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.every((id) => typeof id === 'number' && Number.isInteger(id))
  );
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === 'string';
}

function isOptionalNullableString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string';
}

function isOptionalBoolean(value: unknown): boolean {
  return value === undefined || typeof value === 'boolean';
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

function coerceStrippedAttemptExam(raw: unknown): AttemptExam | null {
  const attemptCheck = validateAttemptExamData(raw);
  if (attemptCheck.ok) {
    return attemptCheck.exam;
  }
  const fullCheck = validateExamData(raw);
  if (fullCheck.ok) {
    return stripAnswerSecrets(fullCheck.exam);
  }
  return null;
}

function isValidActiveAttemptProgress(
  value: unknown,
): value is ActiveAttemptProgress {
  if (!isRecord(value)) return false;
  if (typeof value.attemptId !== 'string' || value.attemptId.length === 0) return false;
  if (typeof value.startedAt !== 'number' || !Number.isFinite(value.startedAt)) return false;
  if (typeof value.endsAt !== 'number' || !Number.isFinite(value.endsAt)) return false;
  if (!isValidExamOverrides(value.overrides)) return false;
  if (!isValidAnswersMap(value.answers)) return false;
  if (!isValidFlaggedIds(value.flaggedIds)) return false;
  if (
    value.currentQuestionIndex !== undefined &&
    (typeof value.currentQuestionIndex !== 'number' ||
      !Number.isInteger(value.currentQuestionIndex) ||
      value.currentQuestionIndex < 0)
  ) {
    return false;
  }
  if (!isOptionalString(value.serverAttemptToken)) return false;
  if (!isOptionalString(value.examSlug)) return false;
  if (!isOptionalString(value.examId)) return false;
  if (
    value.examKind !== undefined &&
    value.examKind !== 'official' &&
    value.examKind !== 'custom'
  ) {
    return false;
  }
  if (
    value.examSource !== undefined &&
    value.examSource !== 'bundled' &&
    value.examSource !== 'cloud' &&
    value.examSource !== 'local'
  ) {
    return false;
  }
  if (!isOptionalNullableString(value.courseSlug)) return false;
  if (!isOptionalBoolean(value.isOfficialExam)) return false;
  if (!isOptionalString(value.studentName)) return false;
  if (!isOptionalBoolean(value.isRetryAttempt)) return false;
  if (!isOptionalString(value.retryFromHistoryId)) return false;
  return true;
}

function extractProgress(attempt: ActiveAttempt | ActiveAttemptProgress): ActiveAttemptProgress {
  const {
    attemptId,
    serverAttemptToken,
    examSlug,
    examId,
    examKind,
    examSource,
    courseSlug,
    isOfficialExam,
    studentName,
    overrides,
    startedAt,
    endsAt,
    answers,
    flaggedIds,
    currentQuestionIndex,
    isRetryAttempt,
    retryFromHistoryId,
  } = attempt;

  return {
    attemptId,
    ...(serverAttemptToken !== undefined ? { serverAttemptToken } : {}),
    ...(examSlug !== undefined ? { examSlug } : {}),
    ...(examId !== undefined ? { examId } : {}),
    ...(examKind !== undefined ? { examKind } : {}),
    ...(examSource !== undefined ? { examSource } : {}),
    ...(courseSlug !== undefined ? { courseSlug } : {}),
    ...(isOfficialExam !== undefined ? { isOfficialExam } : {}),
    ...(studentName !== undefined ? { studentName } : {}),
    overrides,
    startedAt,
    endsAt,
    answers,
    flaggedIds,
    ...(currentQuestionIndex !== undefined ? { currentQuestionIndex } : {}),
    ...(isRetryAttempt !== undefined ? { isRetryAttempt } : {}),
    ...(retryFromHistoryId !== undefined ? { retryFromHistoryId } : {}),
  };
}

function isValidHistoryEntry(value: unknown): value is HistoryEntry {
  if (!isRecord(value)) return false;
  if (typeof value.id !== 'string' || value.id.length === 0) return false;
  if (typeof value.startedAt !== 'number' || !Number.isFinite(value.startedAt)) return false;
  if (typeof value.submittedAt !== 'number' || !Number.isFinite(value.submittedAt)) return false;
  if (
    typeof value.timeTakenSeconds !== 'number' ||
    !Number.isFinite(value.timeTakenSeconds) ||
    value.timeTakenSeconds < 0
  ) {
    return false;
  }
  if (!validateExamData(value.exam).ok) return false;
  if (!isValidExamOverrides(value.overrides)) return false;
  if (!isValidAnswersMap(value.answers)) return false;
  if (!isValidFlaggedIds(value.flaggedIds)) return false;
  if (!isRecord(value.result)) return false;
  if (
    typeof value.result.earnedMarks !== 'number' ||
    !Number.isFinite(value.result.earnedMarks) ||
    typeof value.result.totalMarks !== 'number' ||
    !Number.isFinite(value.result.totalMarks) ||
    typeof value.result.percentage !== 'number' ||
    !Number.isFinite(value.result.percentage) ||
    typeof value.result.passPercentage !== 'number' ||
    !Number.isFinite(value.result.passPercentage) ||
    typeof value.result.passed !== 'boolean' ||
    !isRecord(value.result.questionScores) ||
    !Array.isArray(value.result.bySubject) ||
    !Array.isArray(value.result.bySection)
  ) {
    return false;
  }
  return true;
}

export function saveActiveAttemptExam(
  attemptId: string,
  exam: AttemptExam | Exam,
): boolean {
  const storage = getStorage();
  if (!storage) return false;

  const stripped = coerceStrippedAttemptExam(exam);
  if (!stripped) return false;

  const payload: StoredAttemptExamPayload = {
    attemptId,
    exam: stripped,
  };
  try {
    storage.setItem(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY, JSON.stringify(payload));
    storage.removeItem(ACTIVE_ATTEMPT_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function saveActiveAttemptProgress(
  attempt: ActiveAttempt | ActiveAttemptProgress,
): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(
      ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY,
      JSON.stringify(extractProgress(attempt)),
    );
    return true;
  } catch {
    return false;
  }
}

export function saveActiveAttempt(attempt: ActiveAttempt): boolean {
  const examSaved = saveActiveAttemptExam(attempt.attemptId, attempt.exam);
  if (!examSaved) return false;
  return saveActiveAttemptProgress(attempt);
}

export function loadActiveAttempt(): ActiveAttempt | null {
  const storage = getStorage();
  if (!storage) return null;

  let rawExam: string | null = null;
  let rawProgress: string | null = null;
  let rawLegacy: string | null = null;

  try {
    rawExam = storage.getItem(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY);
    rawProgress = storage.getItem(ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY);
    rawLegacy = storage.getItem(ACTIVE_ATTEMPT_STORAGE_KEY);
  } catch {
    return null;
  }

  // 1. Primary split-key path
  if (rawExam !== null || rawProgress !== null) {
    if (rawExam !== null && rawProgress !== null) {
      try {
        const parsedExamWrapper: unknown = JSON.parse(rawExam);
        const parsedProgress: unknown = JSON.parse(rawProgress);

        if (isValidActiveAttemptProgress(parsedProgress)) {
          let candidateExam: unknown = parsedExamWrapper;
          let examAttemptId: string | null = null;
          if (
            isRecord(parsedExamWrapper) &&
            typeof parsedExamWrapper.attemptId === 'string' &&
            'exam' in parsedExamWrapper
          ) {
            examAttemptId = parsedExamWrapper.attemptId;
            candidateExam = parsedExamWrapper.exam;
          }

          if (examAttemptId === null || examAttemptId === parsedProgress.attemptId) {
            const strippedExam = coerceStrippedAttemptExam(candidateExam);
            if (strippedExam) {
              if (rawLegacy !== null) {
                try {
                  storage.removeItem(ACTIVE_ATTEMPT_STORAGE_KEY);
                } catch {
                  // Ignore cleanup error
                }
              }
              return {
                ...extractProgress(parsedProgress),
                exam: strippedExam,
              };
            }
          }
        }
      } catch {
        // Fall through to clear corrupt payload
      }
    }

    clearActiveAttempt();
    return null;
  }

  // 2. Legacy monolithic key migration path
  if (!rawLegacy) return null;

  try {
    const parsedLegacy: unknown = JSON.parse(rawLegacy);
    if (isRecord(parsedLegacy) && isValidActiveAttemptProgress(parsedLegacy)) {
      const legacyExam = (parsedLegacy as Record<string, unknown>).exam;
      const strippedExam = coerceStrippedAttemptExam(legacyExam);
      if (strippedExam) {
        const migrated: ActiveAttempt = {
          ...extractProgress(parsedLegacy),
          exam: strippedExam,
        };
        // Migrate to split keys & purge legacy key (which may have contained secrets)
        saveActiveAttempt(migrated);
        try {
          storage.removeItem(ACTIVE_ATTEMPT_STORAGE_KEY);
        } catch {
          // Ignore removal error
        }
        return migrated;
      }
    }
  } catch {
    // Fall through to clear corrupt payload
  }

  clearActiveAttempt();
  return null;
}

export function clearActiveAttempt(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY);
    storage.removeItem(ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY);
    storage.removeItem(ACTIVE_ATTEMPT_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function loadActiveResult(): HistoryEntry | null {
  const storage = getStorage();
  if (!storage) return null;

  let raw: string | null = null;
  try {
    raw = storage.getItem(ACTIVE_RESULT_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValidHistoryEntry(parsed)) {
      return parsed;
    }
  } catch {
    // Fall through to clear corrupt payload
  }

  clearActiveResult();
  return null;
}

export function saveActiveResult(entry: HistoryEntry): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(ACTIVE_RESULT_STORAGE_KEY, JSON.stringify(entry));
    return true;
  } catch {
    return false;
  }
}

export function clearActiveResult(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(ACTIVE_RESULT_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
