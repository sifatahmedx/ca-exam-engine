import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stripAnswerSecrets } from '../domain/parser';
import { scoreAttempt } from '../domain/scoring';
import type { AnswerValue, HistoryEntry, SavedCustomExam } from '../domain/types';
import {
  clearCustomExams,
  deleteCustomExam,
  fetchCloudExamAttempt,
  getSavedCustomExamSummary,
  listCustomExams,
  loadCachedOfficialExamOverrides,
  OFFICIAL_OVERRIDES_STORAGE_KEY,
  saveCustomExam,
} from './customExamsDb';
import { clearHistory, listHistory, saveHistoryEntry } from './historyDb';

function makeCustomExam(index: number, addedAt: number): SavedCustomExam {
  return {
    id: `custom-${index}`,
    addedAt,
    exam: {
      examTitle: `Custom CA Exam #${index}`,
      durationMinutes: 90,
      passPercentage: 50,
      questions: [
        {
          id: 1,
          subject: 'Law',
          kind: 'single-choice',
          marks: 2,
          question: `Question ${index}`,
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
        },
      ],
    },
  };
}

function makeHistoryEntry(index: number, submittedAt: number): HistoryEntry {
  const exam = makeCustomExam(index, submittedAt).exam!;
  const answers: Record<number, AnswerValue> = {
    1: { kind: 'single-choice', selectedIndex: 0 },
  };
  return {
    id: `hist-${index}`,
    exam,
    answers,
    flaggedIds: [],
    overrides: { durationMinutes: 90, passPercentage: 50 },
    startedAt: submittedAt - 60_000,
    submittedAt,
    timeTakenSeconds: 60,
    autoSubmittedReason: null,
    result: scoreAttempt(exam, answers),
  };
}

describe('customExamsDb IndexedDB persistence (ADR-0001)', () => {
  const originalIndexedDB = globalThis.indexedDB;

  beforeEach(async () => {
    if (typeof window !== 'undefined') {
      window.localStorage.clear();
    }
    await clearCustomExams();
    await clearHistory();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(globalThis, 'indexedDB', {
      value: originalIndexedDB,
      configurable: true,
      writable: true,
    });
  });

  it('saves, lists newest-first, deletes, and clears Custom Exams', async () => {
    expect((await saveCustomExam(makeCustomExam(1, 1_000))).ok).toBe(true);
    expect((await saveCustomExam(makeCustomExam(2, 3_000))).ok).toBe(true);
    expect((await saveCustomExam(makeCustomExam(3, 2_000))).ok).toBe(true);

    const listed = await listCustomExams();
    expect(listed.available).toBe(true);
    expect(listed.exams.map((e) => e.id)).toEqual(['custom-2', 'custom-3', 'custom-1']);

    const deleted = await deleteCustomExam('custom-3');
    expect(deleted.ok).toBe(true);
    expect((await listCustomExams()).exams.map((e) => e.id)).toEqual([
      'custom-2',
      'custom-1',
    ]);

    const cleared = await clearCustomExams();
    expect(cleared.ok).toBe(true);
    expect((await listCustomExams()).exams).toEqual([]);
  });

  it('does NOT evict Custom Exams when History reaches 15+ entries, and deleting a Custom Exam preserves History', async () => {
    for (let i = 1; i <= 18; i += 1) {
      expect((await saveCustomExam(makeCustomExam(i, i * 1_000))).ok).toBe(true);
      expect((await saveHistoryEntry(makeHistoryEntry(i, i * 1_000))).ok).toBe(true);
    }

    expect((await listHistory()).entries).toHaveLength(15);
    expect((await listCustomExams()).exams).toHaveLength(18);

    await deleteCustomExam('custom-18');
    expect((await listCustomExams()).exams).toHaveLength(17);
    expect((await listHistory()).entries).toHaveLength(15);
  });

  it('degrades gracefully when IndexedDB is unavailable', async () => {
    Object.defineProperty(globalThis, 'indexedDB', {
      value: undefined,
      configurable: true,
      writable: true,
    });

    const listed = await listCustomExams();
    expect(listed.available).toBe(false);
    expect(listed.exams).toEqual([]);
    expect(listed.error).toBeTruthy();

    const saved = await saveCustomExam(makeCustomExam(1, 1_000));
    expect(saved.ok).toBe(false);
    expect(saved.available).toBe(false);
    expect(saved.error).toBeTruthy();

    const deleted = await deleteCustomExam('custom-1');
    expect(deleted.ok).toBe(false);
    expect(deleted.available).toBe(false);
  });

  it('syncs Custom Exams with author attribution to Cloudflare D1 and disables public cloud deletion', async () => {
    const cloudExam: SavedCustomExam = {
      ...makeCustomExam(10, 9_000),
      addedBy: 'Sifat Ahmed',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          id: cloudExam.id,
          addedAt: cloudExam.addedAt,
          addedBy: 'Sifat Ahmed',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          exams: [
            {
              id: cloudExam.id,
              addedAt: cloudExam.addedAt,
              addedBy: 'Sifat Ahmed',
              exam: cloudExam.exam,
            },
          ],
        }),
      })
      .mockRejectedValueOnce(new Error('Network down'));

    vi.stubGlobal('fetch', fetchMock);

    const saved = await saveCustomExam(cloudExam, 'https://example.test');
    expect(saved.ok).toBe(true);
    expect(fetchMock.mock.calls[0][0]).toBe('https://example.test/api/exams');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).addedBy).toBe(
      'Sifat Ahmed',
    );

    const listedCloud = await listCustomExams('https://example.test');
    expect(listedCloud.source).toBe('cloud');
    expect(listedCloud.exams).toHaveLength(1);
    expect(listedCloud.exams[0].id).toBe('custom-10');
    expect(listedCloud.exams[0].addedBy).toBe('Sifat Ahmed');
    expect(listedCloud.exams[0].source).toBe('cloud');

    // Public deletion of cloud exams is disabled client-side
    const deletedCloud = await deleteCustomExam(cloudExam.id, 'https://example.test');
    expect(deletedCloud.ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await saveCustomExam(makeCustomExam(11, 10_000));
    const listedFallback = await listCustomExams('https://example.test');
    expect(listedFallback.source).toBe('local');
    expect(listedFallback.exams.map((e) => e.id)).toContain('custom-11');
  });

  it('parses officialExams from /api/exams into sanitized officialOverrides and caches them in localStorage', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          serverTime: 1_700_000_000_000,
          exams: [],
          officialExams: [
            {
              slug: 'icab-accounting-sample',
              courseSlug: 'icab-accounting-sample',
              title: '  Accounting Level 1  ',
              totalMarks: 100,
              durationMinutes: 90,
            },
            {
              slug: 'icab-it-sample',
              title: 'Information Technology Live',
              totalMarks: 50,
              durationMinutes: 180, // clamped to 120
            },
            {
              slug: 'icab-law-sample',
              title: 'Business Law Live',
              totalMarks: -10, // ignored
              durationMinutes: 0, // ignored
            },
            {
              slug: '   ',
              title: 'Invalid empty slug',
            },
            {
              slug: 'missing-title',
              title: '   ',
            },
          ],
        }),
      })
      .mockRejectedValueOnce(new Error('Offline'));

    vi.stubGlobal('fetch', fetchMock);

    // Offline / no API URL configured defaults officialOverrides to {}
    const offlineDefault = await listCustomExams();
    expect(offlineDefault.officialOverrides).toEqual({});

    const cloudRes = await listCustomExams('https://example.test');
    expect(cloudRes.source).toBe('cloud');
    expect(cloudRes.officialOverrides).toEqual({
      'icab-accounting-sample': {
        slug: 'icab-accounting-sample',
        courseSlug: 'icab-accounting-sample',
        title: 'Accounting Level 1',
        totalMarks: 100,
        durationMinutes: 90,
      },
      'icab-it-sample': {
        slug: 'icab-it-sample',
        title: 'Information Technology Live',
        totalMarks: 50,
        durationMinutes: 120,
      },
      'icab-law-sample': {
        slug: 'icab-law-sample',
        title: 'Business Law Live',
      },
    });

    // Cached in localStorage for instant reload rendering and offline fallback
    expect(window.localStorage.getItem(OFFICIAL_OVERRIDES_STORAGE_KEY)).toBeTruthy();
    expect(loadCachedOfficialExamOverrides()).toEqual(cloudRes.officialOverrides);

    // Offline fallback with API URL still surfaces cached official overrides
    const fallbackRes = await listCustomExams('https://example.test');
    expect(fallbackRes.source).toBe('local');
    expect(fallbackRes.officialOverrides).toEqual(cloudRes.officialOverrides);
  });

  it('supports summary-only cloud GET /api/exams items, officialExamOverrides map, and fetchCloudExamAttempt', async () => {
    const sample = makeCustomExam(99, 50_000);
    const strippedExam = stripAnswerSecrets(sample.exam!);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          exams: [
            {
              id: 'cloud-summary-1',
              examTitle: 'Cloud Accounting Mock',
              subject: 'Accounting',
              subjects: { Accounting: 40 },
              questionCount: 40,
              totalMarks: 100,
              durationMinutes: 90,
              keyStatus: 'official',
              addedAt: 50_000,
              addedBy: 'Nadia Islam',
              courseSlug: 'icab-accounting-sample',
              isOfficial: true,
            },
          ],
          officialExamOverrides: {
            'icab-business-law-sample': {
              examTitle: 'ICAB Business Law Override',
              totalMarks: 94,
              durationMinutes: 60,
            },
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          id: 'cloud-summary-1',
          exam: strippedExam,
          addedAt: 50_000,
          addedBy: 'Nadia Islam',
          courseSlug: 'icab-accounting-sample',
          isOfficial: true,
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    // Works with same-origin empty string '' base URL -> '/api/exams?...'
    const listed = await listCustomExams('');
    expect(listed.source).toBe('cloud');
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/^\/api\/exams\?_t=\d+$/);
    expect(listed.exams).toHaveLength(1);
    expect(listed.exams[0].exam).toBeUndefined();
    expect(getSavedCustomExamSummary(listed.exams[0])).toEqual({
      examTitle: 'Cloud Accounting Mock',
      subject: 'Accounting',
      subjects: { Accounting: 40 },
      questionCount: 40,
      totalMarks: 100,
      durationMinutes: 90,
      keyStatus: 'official',
    });
    expect(listed.officialOverrides['icab-business-law-sample']).toEqual({
      slug: 'icab-business-law-sample',
      title: 'ICAB Business Law Override',
      totalMarks: 94,
      durationMinutes: 60,
    });

    const fetched = await fetchCloudExamAttempt('cloud-summary-1', '');
    expect(String(fetchMock.mock.calls[1][0])).toBe('/api/exams/cloud-summary-1');
    expect(fetched.ok).toBe(true);
    if (fetched.ok) {
      expect(fetched.exam).toEqual(strippedExam);
      expect(fetched.isOfficial).toBe(true);
    }
  });

  it('saves locally as source="local" with cloudWarning on POST /api/exams failure and preserves local exams across cloud sync', async () => {
    const failedUpload = makeCustomExam(42, 12_000);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({
          ok: false,
          error: 'Too many exams uploaded recently.',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          exams: [
            {
              id: 'cloud-peer-1',
              examTitle: 'Shared Peer Exam',
              subject: 'Law',
              subjects: { Law: 10 },
              questionCount: 10,
              totalMarks: 20,
              durationMinutes: 30,
              addedAt: 20_000,
              addedBy: 'Peer Student',
              courseSlug: 'icab-business-law-sample',
              isOfficial: false,
            },
          ],
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const saved = await saveCustomExam(failedUpload, 'https://example.test');
    expect(saved.ok).toBe(true);
    expect(saved.savedLocally).toBe(true);
    expect(saved.cloudWarning).toContain('Too many exams uploaded recently');
    expect(saved.savedEntry?.source).toBe('local');
    expect(saved.savedEntry?.exam).toBeDefined();

    // Subsequent cloud list sync MUST NOT wipe local-only entries!
    const listedAfterSync = await listCustomExams('https://example.test');
    expect(listedAfterSync.source).toBe('cloud');
    expect(listedAfterSync.exams.map((e) => e.id)).toEqual([
      'cloud-peer-1',
      'custom-42',
    ]);
    const preservedLocal = listedAfterSync.exams.find((e) => e.id === 'custom-42');
    expect(preservedLocal?.source).toBe('local');
    expect(preservedLocal?.exam).toBeDefined();

    // Local-only fallback entry can still be deleted even when online
    const delLocal = await deleteCustomExam('custom-42', 'https://example.test');
    expect(delLocal.ok).toBe(true);
  });
});
