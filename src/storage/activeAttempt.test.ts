import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stripAnswerSecrets } from '../domain/parser';
import { scoreAttempt } from '../domain/scoring';
import type { ActiveAttempt, AnswerValue, HistoryEntry } from '../domain/types';
import { TEST_CA_EXAM } from '../test/fixtures';
import {
  ACTIVE_ATTEMPT_EXAM_STORAGE_KEY,
  ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY,
  ACTIVE_ATTEMPT_STORAGE_KEY,
  ACTIVE_RESULT_STORAGE_KEY,
  clearActiveAttempt,
  clearActiveResult,
  loadActiveAttempt,
  loadActiveResult,
  saveActiveAttempt,
  saveActiveAttemptProgress,
  saveActiveResult,
} from './activeAttempt';

const sampleAnswers: Record<number, AnswerValue> = {
  1: {
    kind: 'scenario',
    rows: {
      'r-dep': { kind: 'numeric', raw: '100000' },
      'r-dir': { kind: 'dropdown', selectedIndex: 0 },
    },
  },
  2: { kind: 'single-choice', selectedIndex: 1 },
  3: { kind: 'multiple-response', selectedIndices: [0, 2] },
  4: {
    kind: 'multi-part',
    parts: {
      a: { kind: 'single-choice', selectedIndex: 0 },
      b: { kind: 'numeric', raw: '45000' },
    },
  },
  5: { kind: 'select-blank', blanks: { b1: 0, b2: null } },
  6: { kind: 'numeric', raw: '330000' },
};

const strippedTestExam = stripAnswerSecrets(TEST_CA_EXAM);

const sampleAttempt: ActiveAttempt = {
  attemptId: 'att-ca-1',
  exam: strippedTestExam,
  examSource: 'local',
  overrides: {
    durationMinutes: 60,
    passPercentage: 50,
  },
  startedAt: 1_700_000_000_000,
  endsAt: 1_700_003_600_000,
  answers: sampleAnswers,
  flaggedIds: [1, 5],
  currentQuestionIndex: 0,
};

const sampleHistoryEntry: HistoryEntry = {
  id: 'att-ca-1',
  exam: TEST_CA_EXAM,
  answers: sampleAnswers,
  flaggedIds: [1, 5],
  overrides: sampleAttempt.overrides,
  startedAt: 1_700_000_000_000,
  submittedAt: 1_700_001_000_000,
  timeTakenSeconds: 1000,
  autoSubmittedReason: null,
  result: scoreAttempt(TEST_CA_EXAM, sampleAnswers),
};

describe('activeAttempt localStorage persistence (split keys & zero secret leakage)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('uses CA Exam Engine split storage keys alongside legacy key constant', () => {
    expect(ACTIVE_ATTEMPT_STORAGE_KEY).toBe('ca-exam-engine:active-attempt:v1');
    expect(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY).toBe('ca-exam-engine:active-attempt-exam:v1');
    expect(ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY).toBe(
      'ca-exam-engine:active-attempt-progress:v1',
    );
    expect(ACTIVE_RESULT_STORAGE_KEY).toBe('ca-exam-engine:active-result:v1');
  });

  it('persists secret-stripped AttemptExam and progress in split keys with ZERO answer secrets in localStorage', () => {
    expect(loadActiveAttempt()).toBeNull();

    expect(saveActiveAttempt(sampleAttempt)).toBe(true);
    const rawExam = window.localStorage.getItem(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY) ?? '';
    const rawProgress =
      window.localStorage.getItem(ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY) ?? '';

    expect(rawExam.length).toBeGreaterThan(0);
    expect(rawProgress.length).toBeGreaterThan(0);
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_STORAGE_KEY)).toBeNull();

    // ZERO answer secrets anywhere in localStorage
    const combined = `${rawExam}\n${rawProgress}`;
    expect(combined).not.toContain('correctIndex');
    expect(combined).not.toContain('correctIndices');
    expect(combined).not.toContain('correctValue');
    expect(combined).not.toContain('tolerance');
    expect(combined).not.toContain('explanation');

    // Progress key does NOT duplicate exam payload
    expect(rawProgress).not.toContain(TEST_CA_EXAM.examTitle);

    expect(loadActiveAttempt()).toEqual(sampleAttempt);

    // Updating progress only writes the small progress key and leaves exam key untouched
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const updatedAttempt: ActiveAttempt = {
      ...sampleAttempt,
      currentQuestionIndex: 3,
      flaggedIds: [2],
    };
    expect(saveActiveAttemptProgress(updatedAttempt)).toBe(true);
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(setItemSpy.mock.calls[0][0]).toBe(ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY);
    expect(loadActiveAttempt()).toEqual(updatedAttempt);
    setItemSpy.mockRestore();

    clearActiveAttempt();
    expect(loadActiveAttempt()).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY)).toBeNull();
  });

  it('migrates legacy monolithic active-attempt key, strips answer secrets, and deletes the legacy key', () => {
    window.localStorage.setItem(
      ACTIVE_ATTEMPT_STORAGE_KEY,
      JSON.stringify({
        ...sampleAttempt,
        exam: TEST_CA_EXAM, // legacy payload had unstripped full Exam
      }),
    );

    const loaded = loadActiveAttempt();
    expect(loaded).not.toBeNull();
    expect(loaded?.attemptId).toBe(sampleAttempt.attemptId);
    expect(loaded?.exam).toEqual(strippedTestExam);

    // Legacy key removed and migrated split exam key has zero secrets
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_STORAGE_KEY)).toBeNull();
    const migratedRaw =
      window.localStorage.getItem(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY) ?? '';
    expect(migratedRaw).not.toContain('correctIndex');
    expect(migratedRaw).not.toContain('explanation');
  });

  it('rejects and clears corrupt JSON, legacy plain-number answers, invalid overrides, or malformed exams', () => {
    window.localStorage.setItem(ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY, '{not valid json');
    window.localStorage.setItem(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY, '{}');
    expect(loadActiveAttempt()).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY)).toBeNull();

    // Legacy plain-number answer { 1: 0 }
    window.localStorage.setItem(
      ACTIVE_ATTEMPT_STORAGE_KEY,
      JSON.stringify({
        ...sampleAttempt,
        answers: { 1: 0 },
      }),
    );
    expect(loadActiveAttempt()).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_STORAGE_KEY)).toBeNull();

    // Invalid ExamOverrides (passPercentage > 100)
    window.localStorage.setItem(
      ACTIVE_ATTEMPT_STORAGE_KEY,
      JSON.stringify({
        ...sampleAttempt,
        overrides: { durationMinutes: 60, passPercentage: 120 },
      }),
    );
    expect(loadActiveAttempt()).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_STORAGE_KEY)).toBeNull();

    // Corrupted AttemptExam structure clears cleanly instead of crash-looping
    window.localStorage.setItem(
      ACTIVE_ATTEMPT_EXAM_STORAGE_KEY,
      JSON.stringify({
        attemptId: sampleAttempt.attemptId,
        exam: { examTitle: 'Broken', durationMinutes: 60, questions: [{ id: 'bad' }] },
      }),
    );
    window.localStorage.setItem(
      ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY,
      JSON.stringify({ ...sampleAttempt, exam: undefined }),
    );
    expect(loadActiveAttempt()).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY)).toBeNull();
  });

  it('returns false gracefully on QuotaExceededError without throwing', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    expect(saveActiveAttempt(sampleAttempt)).toBe(false);
    expect(saveActiveAttemptProgress(sampleAttempt)).toBe(false);
    expect(saveActiveResult(sampleHistoryEntry)).toBe(false);
    spy.mockRestore();
  });

  it('saves, loads, clears, and strictly validates active Result state', () => {
    expect(loadActiveResult()).toBeNull();

    expect(saveActiveResult(sampleHistoryEntry)).toBe(true);
    expect(window.localStorage.getItem(ACTIVE_RESULT_STORAGE_KEY)).not.toBeNull();
    expect(loadActiveResult()).toEqual(sampleHistoryEntry);

    clearActiveResult();
    expect(loadActiveResult()).toBeNull();

    window.localStorage.setItem(ACTIVE_RESULT_STORAGE_KEY, 'corrupt{{{');
    expect(loadActiveResult()).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_RESULT_STORAGE_KEY)).toBeNull();

    // Corrupt exam inside HistoryEntry is rejected and cleared
    window.localStorage.setItem(
      ACTIVE_RESULT_STORAGE_KEY,
      JSON.stringify({
        ...sampleHistoryEntry,
        exam: { examTitle: '', durationMinutes: 0, questions: [] },
      }),
    );
    expect(loadActiveResult()).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_RESULT_STORAGE_KEY)).toBeNull();
  });
});
