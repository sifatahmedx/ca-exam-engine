import type {
  ActiveAttempt,
  AnswerValue,
  ExamOverrides,
  HistoryEntry,
  ProFormaRowAnswer,
  SubPartAnswer,
} from '../domain/types';

export const ACTIVE_ATTEMPT_STORAGE_KEY = 'ca-exam-engine:active-attempt:v1';
export const ACTIVE_RESULT_STORAGE_KEY = 'ca-exam-engine:active-result:v1';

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

function isValidActiveAttempt(value: unknown): value is ActiveAttempt {
  if (!isRecord(value)) return false;
  if (typeof value.attemptId !== 'string' || value.attemptId.length === 0) return false;
  if (typeof value.startedAt !== 'number' || !Number.isFinite(value.startedAt)) return false;
  if (typeof value.endsAt !== 'number' || !Number.isFinite(value.endsAt)) return false;
  if (!isRecord(value.exam) || !Array.isArray(value.exam.questions)) return false;
  if (!isValidExamOverrides(value.overrides)) return false;
  if (!isValidAnswersMap(value.answers)) return false;
  if (!isValidFlaggedIds(value.flaggedIds)) return false;
  return true;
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
  if (!isRecord(value.exam) || !Array.isArray(value.exam.questions)) return false;
  if (!isValidExamOverrides(value.overrides)) return false;
  if (!isValidAnswersMap(value.answers)) return false;
  if (!isValidFlaggedIds(value.flaggedIds)) return false;
  if (!isRecord(value.result)) return false;
  if (
    typeof value.result.earnedMarks !== 'number' ||
    typeof value.result.totalMarks !== 'number' ||
    typeof value.result.percentage !== 'number' ||
    typeof value.result.passed !== 'boolean' ||
    !isRecord(value.result.questionScores) ||
    !Array.isArray(value.result.bySubject) ||
    !Array.isArray(value.result.bySection)
  ) {
    return false;
  }
  return true;
}

export function loadActiveAttempt(): ActiveAttempt | null {
  const storage = getStorage();
  if (!storage) return null;

  let raw: string | null = null;
  try {
    raw = storage.getItem(ACTIVE_ATTEMPT_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValidActiveAttempt(parsed)) {
      return parsed;
    }
  } catch {
    // Fall through to clear corrupt payload
  }

  clearActiveAttempt();
  return null;
}

export function saveActiveAttempt(attempt: ActiveAttempt): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(ACTIVE_ATTEMPT_STORAGE_KEY, JSON.stringify(attempt));
    return true;
  } catch {
    return false;
  }
}

export function clearActiveAttempt(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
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
