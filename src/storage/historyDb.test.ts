import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { scoreAttempt } from '../domain/scoring';
import type { AnswerValue, Exam, HistoryEntry } from '../domain/types';
import { openAppDb, resetAppDbCache } from './indexedDb';
import {
  HISTORY_DB_NAME,
  HISTORY_DB_VERSION,
  MAX_HISTORY_ENTRIES,
  clearHistory,
  deleteHistoryEntry,
  getHistoryEntry,
  listHistory,
  saveHistoryEntry,
} from './historyDb';

function makeEntry(index: number, submittedAt: number): HistoryEntry {
  const exam: Exam = {
    examTitle: `CA Exam #${index}`,
    durationMinutes: 45,
    passPercentage: 50,
    questions: [
      {
        id: 1,
        subject: 'Accounting',
        kind: 'single-choice',
        marks: 2,
        question: `Question ${index}`,
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 0,
      },
    ],
  };
  const answers: Record<number, AnswerValue> = {
    1: { kind: 'single-choice', selectedIndex: 0 },
  };
  return {
    id: `entry-${index}`,
    exam,
    answers,
    flaggedIds: [],
    overrides: { durationMinutes: 45, passPercentage: 50 },
    startedAt: submittedAt - 60_000,
    submittedAt,
    timeTakenSeconds: 60,
    autoSubmittedReason: null,
    result: scoreAttempt(exam, answers),
  };
}

describe('historyDb IndexedDB persistence (ADR-0001)', () => {
  const originalIndexedDB = globalThis.indexedDB;

  beforeEach(async () => {
    await clearHistory();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'indexedDB', {
      value: originalIndexedDB,
      configurable: true,
      writable: true,
    });
  });

  it('uses ca-exam-engine-db v1', () => {
    expect(HISTORY_DB_NAME).toBe('ca-exam-engine-db');
    expect(HISTORY_DB_VERSION).toBe(1);
  });

  it('saves, lists newest-first, fetches by id, deletes, and clears HistoryEntries', async () => {
    const older = makeEntry(1, 1_000);
    const newer = makeEntry(2, 2_000);
    const middle = makeEntry(3, 1_500);

    expect((await saveHistoryEntry(older)).ok).toBe(true);
    expect((await saveHistoryEntry(newer)).ok).toBe(true);
    expect((await saveHistoryEntry(middle)).ok).toBe(true);

    const listed = await listHistory();
    expect(listed.available).toBe(true);
    expect(listed.entries.map((e) => e.id)).toEqual(['entry-2', 'entry-3', 'entry-1']);

    const fetched = await getHistoryEntry('entry-3');
    expect(fetched.available).toBe(true);
    expect(fetched.entry?.exam.examTitle).toBe('CA Exam #3');

    const missing = await getHistoryEntry('does-not-exist');
    expect(missing.available).toBe(true);
    expect(missing.entry).toBeNull();

    const deleted = await deleteHistoryEntry('entry-3');
    expect(deleted.ok).toBe(true);
    expect((await listHistory()).entries.map((e) => e.id)).toEqual([
      'entry-2',
      'entry-1',
    ]);

    const cleared = await clearHistory();
    expect(cleared.ok).toBe(true);
    expect((await listHistory()).entries).toEqual([]);
  });

  it('automatically evicts the oldest HistoryEntries beyond the 15-entry cap', async () => {
    expect(MAX_HISTORY_ENTRIES).toBe(15);

    for (let i = 1; i <= 18; i += 1) {
      const res = await saveHistoryEntry(makeEntry(i, i * 1_000));
      expect(res.ok).toBe(true);
    }

    const listed = await listHistory();
    expect(listed.available).toBe(true);
    expect(listed.entries).toHaveLength(15);
    expect(listed.entries[0].id).toBe('entry-18');
    expect(listed.entries[14].id).toBe('entry-4');
    expect((await getHistoryEntry('entry-1')).entry).toBeNull();
    expect((await getHistoryEntry('entry-3')).entry).toBeNull();
    expect((await getHistoryEntry('entry-4')).entry).not.toBeNull();
  });

  it('degrades gracefully without throwing when IndexedDB is unavailable', async () => {
    Object.defineProperty(globalThis, 'indexedDB', {
      value: undefined,
      configurable: true,
      writable: true,
    });

    const listRes = await listHistory();
    expect(listRes.available).toBe(false);
    expect(listRes.entries).toEqual([]);
    expect(listRes.error).toBeTruthy();

    const saveRes = await saveHistoryEntry(makeEntry(1, 1_000));
    expect(saveRes.ok).toBe(false);
    expect(saveRes.available).toBe(false);
    expect(saveRes.error).toBeTruthy();

    const getRes = await getHistoryEntry('entry-1');
    expect(getRes.available).toBe(false);
    expect(getRes.entry).toBeNull();

    const delRes = await deleteHistoryEntry('entry-1');
    expect(delRes.ok).toBe(false);
    expect(delRes.available).toBe(false);

    const clearRes = await clearHistory();
    expect(clearRes.ok).toBe(false);
    expect(clearRes.available).toBe(false);
  });

  it('reuses a cached IDBDatabase connection across calls and resets cleanly on onclose', async () => {
    resetAppDbCache();
    const db1 = await openAppDb();
    const db2 = await openAppDb();
    expect(db1).toBe(db2);

    // Trigger onclose handler to invalidate cache
    if (typeof db1.onclose === 'function') {
      db1.onclose(new Event('close'));
    }
    const db3 = await openAppDb();
    expect(db3).not.toBe(db1);
  });
});
