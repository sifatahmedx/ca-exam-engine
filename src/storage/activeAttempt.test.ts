import { beforeEach, describe, expect, it } from 'vitest';
import { scoreAttempt } from '../domain/scoring';
import type { ActiveAttempt, AnswerValue, HistoryEntry } from '../domain/types';
import { TEST_CA_EXAM } from '../test/fixtures';
import {
  ACTIVE_ATTEMPT_STORAGE_KEY,
  ACTIVE_RESULT_STORAGE_KEY,
  clearActiveAttempt,
  clearActiveResult,
  loadActiveAttempt,
  loadActiveResult,
  saveActiveAttempt,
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

const sampleAttempt: ActiveAttempt = {
  attemptId: 'att-ca-1',
  exam: TEST_CA_EXAM,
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

describe('activeAttempt localStorage persistence (ADR-0001)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('uses CA Exam Engine storage keys', () => {
    expect(ACTIVE_ATTEMPT_STORAGE_KEY).toBe('ca-exam-engine:active-attempt:v1');
    expect(ACTIVE_RESULT_STORAGE_KEY).toBe('ca-exam-engine:active-result:v1');
  });

  it('saves, loads, and clears an active Attempt with all AnswerValue variants', () => {
    expect(loadActiveAttempt()).toBeNull();

    expect(saveActiveAttempt(sampleAttempt)).toBe(true);
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_STORAGE_KEY)).not.toBeNull();
    expect(loadActiveAttempt()).toEqual(sampleAttempt);

    clearActiveAttempt();
    expect(loadActiveAttempt()).toBeNull();
  });

  it('rejects and clears corrupt JSON, legacy plain-number answers, or invalid overrides', () => {
    window.localStorage.setItem(ACTIVE_ATTEMPT_STORAGE_KEY, '{not valid json');
    expect(loadActiveAttempt()).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_ATTEMPT_STORAGE_KEY)).toBeNull();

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
  });

  it('saves, loads, clears, and safely recovers active Result state', () => {
    expect(loadActiveResult()).toBeNull();

    expect(saveActiveResult(sampleHistoryEntry)).toBe(true);
    expect(window.localStorage.getItem(ACTIVE_RESULT_STORAGE_KEY)).not.toBeNull();
    expect(loadActiveResult()).toEqual(sampleHistoryEntry);

    clearActiveResult();
    expect(loadActiveResult()).toBeNull();

    window.localStorage.setItem(ACTIVE_RESULT_STORAGE_KEY, 'corrupt{{{');
    expect(loadActiveResult()).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_RESULT_STORAGE_KEY)).toBeNull();
  });
});
