import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LEADERBOARD_MIN_PERCENTAGE,
  OFFICIAL_LEADERBOARD_COURSES,
} from '../config/leaderboard';
import { TEST_CA_EXAM } from '../test/fixtures';
import {
  clearLeaderboardMemoryCache,
  computeCourseLeaderboard,
  fetchLeaderboard,
  getCachedLeaderboardSnapshot,
  isCodeName,
  loadLocalExamLeaderboards,
  loadLocalLeaderboard,
  loadSavedStudentName,
  normalizeStudentName,
  saveStudentName,
  startServerAttempt,
  submitLeaderboardScore,
  toStudentKey,
} from './leaderboard';

describe('Leaderboard storage & 33% qualification rules', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearLeaderboardMemoryCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('normalizes and persists student names across sessions', () => {
    expect(normalizeStudentName('   Sifat   Ahmed   ')).toBe('Sifat Ahmed');
    saveStudentName('   Sifat   Ahmed  ');
    expect(loadSavedStudentName()).toBe('Sifat Ahmed');
  });

  it('initializes all 7 official ICAB courses cleanly and uses MGT short label', () => {
    const data = loadLocalLeaderboard();
    expect(OFFICIAL_LEADERBOARD_COURSES).toHaveLength(7);
    for (const course of OFFICIAL_LEADERBOARD_COURSES) {
      expect(data[course.slug]).toEqual([]);
      expect(course.shortLabel).not.toMatch(/mgmt/i);
    }
    const mgt = OFFICIAL_LEADERBOARD_COURSES.find(
      (c) => c.slug === 'icab-management-information-sample',
    );
    expect(mgt?.shortLabel).toBe('MGT');
  });

  it('merges syntax variants of regular human names while keeping code names separate', async () => {
    const baseKey = toStudentKey('Sifat Ahmed');
    expect(toStudentKey('sifat-ahmed')).toBe(baseKey);
    expect(toStudentKey('Sifat_Ahmed')).toBe(baseKey);
    expect(toStudentKey('Sifat. Ahmed')).toBe(baseKey);
    expect(toStudentKey('SifatAhmed')).toBe(baseKey);
    expect(toStudentKey('SIFAT  AHMED')).toBe(baseKey);

    expect(isCodeName('Agent_007')).toBe(true);
    expect(isCodeName('Agent-007')).toBe(true);
    expect(isCodeName('@Gemini')).toBe(true);
    expect(isCodeName('_gemini_')).toBe(true);
    expect(isCodeName('x_x')).toBe(true);
    expect(isCodeName('CA-01')).toBe(true);
    expect(isCodeName('Sifat Ahmed')).toBe(false);

    expect(toStudentKey('Agent_007')).not.toBe(toStudentKey('Agent-007'));
    expect(toStudentKey('Agent-007')).not.toBe(toStudentKey('Agent007'));
    expect(toStudentKey('@Gemini')).not.toBe(toStudentKey('Gemini'));
    expect(toStudentKey('_gemini_')).not.toBe(toStudentKey('Gemini'));
    expect(toStudentKey('x_x')).not.toBe(toStudentKey('x-x'));

    await submitLeaderboardScore({
      courseSlug: 'icab-management-information-sample',
      studentName: 'Sifat Ahmed',
      earnedMarks: 60,
      totalMarks: 100,
      percentage: 60,
      timeTakenSeconds: 1800,
      submittedAt: 1000,
    });
    const mergedRes = await submitLeaderboardScore({
      courseSlug: 'icab-management-information-sample',
      studentName: 'Sifat-Ahmed',
      earnedMarks: 78,
      totalMarks: 100,
      percentage: 78,
      timeTakenSeconds: 1400,
      submittedAt: 2000,
    });
    expect(mergedRes.message).toContain('MGT Leaderboard updated');

    await submitLeaderboardScore({
      courseSlug: 'icab-management-information-sample',
      studentName: 'Agent_007',
      earnedMarks: 70,
      totalMarks: 100,
      percentage: 70,
      timeTakenSeconds: 1200,
      submittedAt: 3000,
    });
    await submitLeaderboardScore({
      courseSlug: 'icab-management-information-sample',
      studentName: 'Agent-007',
      earnedMarks: 65,
      totalMarks: 100,
      percentage: 65,
      timeTakenSeconds: 1100,
      submittedAt: 4000,
    });

    const board = loadLocalLeaderboard()['icab-management-information-sample'];
    expect(board).toHaveLength(3);
    expect(board.map((e) => e.studentName)).toEqual([
      'Sifat-Ahmed',
      'Agent_007',
      'Agent-007',
    ]);
    expect(board[0].percentage).toBe(78);
  });

  it('requires at least 33% of total marks to update the course leaderboard', async () => {
    const below = await submitLeaderboardScore({
      courseSlug: 'icab-accounting-sample',
      studentName: 'Sifat Ahmed',
      earnedMarks: 32.99,
      totalMarks: 100,
      percentage: 32.99,
      timeTakenSeconds: 600,
      submittedAt: 1000,
    });
    expect(below.status).toBe('below-threshold');
    expect(loadLocalLeaderboard()['icab-accounting-sample']).toHaveLength(0);

    const exact = await submitLeaderboardScore({
      courseSlug: 'icab-accounting-sample',
      studentName: 'Sifat Ahmed',
      earnedMarks: 33,
      totalMarks: 100,
      percentage: LEADERBOARD_MIN_PERCENTAGE,
      timeTakenSeconds: 700,
      submittedAt: 2000,
    });
    expect(exact.status).toBe('local-only');
    expect(loadLocalLeaderboard()['icab-accounting-sample']).toHaveLength(1);
  });

  it('keeps best score per student per course and ranks ties by faster completion time', async () => {
    // Student A: 70% then 55% (lower ignored), then 85% (higher replaces)
    await submitLeaderboardScore({
      courseSlug: 'icab-assurance-sample',
      studentName: 'Sifat Ahmed',
      earnedMarks: 70,
      totalMarks: 100,
      percentage: 70,
      timeTakenSeconds: 1800,
      submittedAt: 1000,
    });
    await submitLeaderboardScore({
      courseSlug: 'icab-assurance-sample',
      studentName: 'sifat ahmed',
      earnedMarks: 55,
      totalMarks: 100,
      percentage: 55,
      timeTakenSeconds: 900,
      submittedAt: 2000,
    });
    await submitLeaderboardScore({
      courseSlug: 'icab-assurance-sample',
      studentName: 'Sifat Ahmed',
      earnedMarks: 85,
      totalMarks: 100,
      percentage: 85,
      timeTakenSeconds: 1500,
      submittedAt: 3000,
    });

    // Student B: same 85% but faster (1100s) -> should rank #1
    await submitLeaderboardScore({
      courseSlug: 'icab-assurance-sample',
      studentName: 'Nadia Islam',
      earnedMarks: 85,
      totalMarks: 100,
      percentage: 85,
      timeTakenSeconds: 1100,
      submittedAt: 4000,
    });

    const board = loadLocalLeaderboard()['icab-assurance-sample'];
    expect(board).toHaveLength(2);
    expect(board[0].studentName).toBe('Nadia Islam');
    expect(board[0].timeTakenSeconds).toBe(1100);
    expect(board[1].studentName).toBe('Sifat Ahmed');
    expect(board[1].percentage).toBe(85);
  });

  it('ignores partial Retry attempts and non-official Custom exams', async () => {
    const retryRes = await submitLeaderboardScore({
      courseSlug: 'icab-accounting-sample',
      studentName: 'Sifat Ahmed',
      earnedMarks: 90,
      totalMarks: 100,
      percentage: 90,
      timeTakenSeconds: 500,
      submittedAt: 1000,
      isRetryAttempt: true,
    });
    expect(retryRes.status).toBe('ineligible');

    const customRes = await submitLeaderboardScore({
      courseSlug: undefined,
      studentName: 'Sifat Ahmed',
      earnedMarks: 90,
      totalMarks: 100,
      percentage: 90,
      timeTakenSeconds: 500,
      submittedAt: 1000,
    });
    expect(customRes.status).toBe('ineligible');
    expect(loadLocalLeaderboard()['icab-accounting-sample']).toHaveLength(0);
  });

  it('fetches live leaderboard with cache-busting query, D1 courseDefinitions, and returns online rankings', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        courseDefinitions: [
          {
            slug: 'icab-accounting-sample',
            courseName: 'Accounting',
            shortLabel: 'Accounting',
            subject: 'Accounting',
            totalMarks: 100,
          },
          {
            slug: 'icab-management-information-sample',
            courseName: 'Management Information',
            shortLabel: 'MGT',
            subject: 'Management Information',
            totalMarks: 100,
          },
        ],
        courses: {
          'icab-accounting-sample': [
            {
              courseSlug: 'icab-accounting-sample',
              studentKey: 'name:nadiaislam',
              studentName: 'Nadia Islam',
              earnedMarks: 82,
              totalMarks: 100,
              percentage: 82,
              timeTakenSeconds: 1200,
              submittedAt: 5000,
            },
          ],
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchLeaderboard('https://example.test/api/leaderboard');
    expect(result.mode).toBe('online');
    expect(result.error).toBeUndefined();
    expect(result.courseDefinitions).toHaveLength(2);
    expect(result.courseDefinitions?.[1].shortLabel).toBe('MGT');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /^https:\/\/example\.test\/api\/leaderboard\?_t=\d+$/,
    );
    expect(result.data['icab-accounting-sample']).toHaveLength(1);
    expect(result.data['icab-accounting-sample'][0].studentName).toBe('Nadia Islam');
  });

  it('starts a server attempt token and submits raw answers via /api/attempts/submit without sending client marks', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          attemptToken: 'srv-token-123',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          status: 'updated',
          courses: {
            'icab-accounting-sample': [
              {
                courseSlug: 'icab-accounting-sample',
                studentKey: 'name:nadiaislam',
                studentName: 'Nadia Islam',
                earnedMarks: 90,
                totalMarks: 100,
                percentage: 90,
                timeTakenSeconds: 1000,
                submittedAt: 1000,
              },
              {
                courseSlug: 'icab-accounting-sample',
                studentKey: 'name:sifatahmed',
                studentName: 'Sifat Ahmed',
                earnedMarks: 75,
                totalMarks: 100,
                percentage: 75,
                timeTakenSeconds: 1400,
                submittedAt: 2000,
              },
            ],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          status: 'kept-better',
          courses: {
            'icab-accounting-sample': [
              {
                courseSlug: 'icab-accounting-sample',
                studentKey: 'name:nadiaislam',
                studentName: 'Nadia Islam',
                earnedMarks: 90,
                totalMarks: 100,
                percentage: 90,
                timeTakenSeconds: 1000,
                submittedAt: 1000,
              },
              {
                courseSlug: 'icab-accounting-sample',
                studentKey: 'name:sifatahmed',
                studentName: 'Sifat Ahmed',
                earnedMarks: 75,
                totalMarks: 100,
                percentage: 75,
                timeTakenSeconds: 1400,
                submittedAt: 2000,
              },
            ],
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const token = await startServerAttempt(
      {
        courseSlug: 'icab-accounting-sample',
        studentName: 'Sifat Ahmed',
        durationMinutes: 90,
      },
      'https://example.test/api/leaderboard',
    );
    expect(token).toBe('srv-token-123');
    expect(fetchMock.mock.calls[0][0]).toBe('https://example.test/api/attempts/start');

    const answers = { 2: { kind: 'single-choice' as const, selectedIndex: 1 } };
    const updated = await submitLeaderboardScore(
      {
        courseSlug: 'icab-accounting-sample',
        studentName: 'Sifat Ahmed',
        serverAttemptToken: token!,
        answers,
        earnedMarks: 75,
        totalMarks: 100,
        percentage: 75,
        timeTakenSeconds: 1400,
        submittedAt: 2000,
      },
      'https://example.test/api/leaderboard',
    );
    expect(updated.mode).toBe('online');
    expect(updated.status).toBe('updated');
    expect(updated.rank).toBe(2);
    expect(updated.totalRanked).toBe(2);
    expect(updated.message).toContain('Ranked #2 of 2');
    expect(fetchMock.mock.calls[1][0]).toBe('https://example.test/api/attempts/submit');
    const submittedBody = JSON.parse(String(fetchMock.mock.calls[1][1].body));
    expect(submittedBody).toEqual({
      attemptToken: 'srv-token-123',
      answers,
    });
    expect(submittedBody.earnedMarks).toBeUndefined();
    expect(submittedBody.percentage).toBeUndefined();

    const keptBetter = await submitLeaderboardScore(
      {
        courseSlug: 'icab-accounting-sample',
        studentName: 'Sifat Ahmed',
        serverAttemptToken: 'srv-token-456',
        answers,
        earnedMarks: 60,
        totalMarks: 100,
        percentage: 60,
        timeTakenSeconds: 1500,
        submittedAt: 3000,
      },
      'https://example.test/api/leaderboard',
    );
    expect(keptBetter.status).toBe('kept-better');
    expect(keptBetter.rank).toBe(2);
    expect(keptBetter.message).toContain('#2 of 2');

    // Missing server token when online falls back to local-only notice cleanly
    const missingToken = await submitLeaderboardScore(
      {
        courseSlug: 'icab-accounting-sample',
        studentName: 'Sifat Ahmed',
        earnedMarks: 75,
        totalMarks: 100,
        percentage: 75,
        timeTakenSeconds: 1400,
        submittedAt: 4000,
      },
      'https://example.test/api/leaderboard',
    );
    expect(missingToken.status).toBe('local-only');
    expect(missingToken.mode).toBe('local');
  });

  it('falls back cleanly to cached local leaderboard when network fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));

    const fetchRes = await fetchLeaderboard('https://example.test/exec');
    expect(fetchRes.mode).toBe('local');
    expect(fetchRes.error).toContain('temporarily unreachable');
  });

  it('aggregates cumulative marks across multiple official exams and enforces tie-breakers', () => {
    const officialExams = [
      {
        examId: 'icab-accounting-sample',
        courseSlug: 'icab-accounting-sample',
        title: 'Sample Paper 1',
        subject: 'Accounting',
        totalMarks: 100,
        examKind: 'official' as const,
        isOfficial: true,
      },
      {
        examId: 'acc-paper-2',
        courseSlug: 'icab-accounting-sample',
        title: 'Sample Paper 2',
        subject: 'Accounting',
        totalMarks: 50,
        examKind: 'official' as const,
        isOfficial: true,
      },
      {
        examId: 'custom-unapproved',
        courseSlug: 'icab-accounting-sample',
        title: 'Unapproved Practice',
        subject: 'Accounting',
        totalMarks: 100,
        examKind: 'custom' as const,
        isOfficial: false,
      },
    ];

    const examBoards = {
      'icab-accounting-sample': [
        {
          examId: 'icab-accounting-sample',
          courseSlug: 'icab-accounting-sample',
          studentKey: 'name:alice',
          studentName: 'Alice',
          earnedMarks: 80,
          totalMarks: 100,
          percentage: 80,
          timeTakenSeconds: 1800,
          submittedAt: 1000,
        },
        {
          examId: 'icab-accounting-sample',
          courseSlug: 'icab-accounting-sample',
          studentKey: 'name:bob',
          studentName: 'Bob',
          earnedMarks: 40,
          totalMarks: 100,
          percentage: 40,
          timeTakenSeconds: 900,
          submittedAt: 1500,
        },
        {
          examId: 'icab-accounting-sample',
          courseSlug: 'icab-accounting-sample',
          studentKey: 'name:cara',
          studentName: 'Cara',
          earnedMarks: 80,
          totalMarks: 100,
          percentage: 80,
          timeTakenSeconds: 1200,
          submittedAt: 2000,
        },
      ],
      'acc-paper-2': [
        {
          examId: 'acc-paper-2',
          courseSlug: 'icab-accounting-sample',
          studentKey: 'name:bob',
          studentName: 'Bob',
          earnedMarks: 40,
          totalMarks: 50,
          percentage: 80,
          timeTakenSeconds: 600,
          submittedAt: 3000,
        },
        {
          examId: 'acc-paper-2',
          courseSlug: 'icab-accounting-sample',
          studentKey: 'name:dave',
          studentName: 'Dave',
          earnedMarks: 15, // 30% (< 33%) -> excluded
          totalMarks: 50,
          percentage: 30,
          timeTakenSeconds: 500,
          submittedAt: 3500,
        },
      ],
      'custom-unapproved': [
        {
          examId: 'custom-unapproved',
          courseSlug: 'icab-accounting-sample',
          studentKey: 'name:dave',
          studentName: 'Dave',
          earnedMarks: 95,
          totalMarks: 100,
          percentage: 95,
          timeTakenSeconds: 400,
          submittedAt: 4000,
        },
      ],
    };

    const overall = computeCourseLeaderboard(
      'icab-accounting-sample',
      officialExams,
      examBoards,
    );

    // Dave's 30% official attempt and unapproved custom exam are excluded
    expect(overall.map((e) => e.studentName)).toEqual(['Cara', 'Alice', 'Bob']);

    // Cara (80/100 = 80% avg) beats Alice (80/100 = 80% avg, slower time)
    // and both beat Bob (40+40 = 80/150 = 53.33% avg) on attempted average %
    expect(overall[0]).toMatchObject({
      studentName: 'Cara',
      earnedMarks: 80,
      totalMarks: 150,
      averagePercentage: 80,
      examsCompleted: 1,
      totalOfficialExams: 2,
    });
    expect(overall[1]).toMatchObject({
      studentName: 'Alice',
      earnedMarks: 80,
      totalMarks: 150,
      averagePercentage: 80,
    });
    expect(overall[2]).toMatchObject({
      studentName: 'Bob',
      earnedMarks: 80,
      totalMarks: 150,
      averagePercentage: 53.33,
      examsCompleted: 2,
      totalOfficialExams: 2,
      timeTakenSeconds: 1500,
    });

    // Promoting the custom exam carries over Dave's 95/100 immediately
    const promoted = officialExams.map((e) =>
      e.examId === 'custom-unapproved' ? { ...e, isOfficial: true } : e,
    );
    const afterPromotion = computeCourseLeaderboard(
      'icab-accounting-sample',
      promoted,
      examBoards,
    );
    expect(afterPromotion[0].studentName).toBe('Dave');
    expect(afterPromotion[0].earnedMarks).toBe(95);
    expect(afterPromotion[0].totalMarks).toBe(250);
  });

  it('tracks standalone Custom Exam per-exam rankings without affecting Course Overall', async () => {
    const res = await submitLeaderboardScore({
      examId: 'custom-exam-123',
      examKind: 'custom',
      isOfficial: false,
      examTitle: 'Extra Accounting Mock',
      courseSlug: 'icab-accounting-sample',
      studentName: 'Nadia Islam',
      earnedMarks: 88,
      totalMarks: 100,
      percentage: 88,
      timeTakenSeconds: 900,
      submittedAt: 5000,
    });

    expect(res.status).toBe('local-only');
    expect(res.isOfficial).toBe(false);
    expect(res.rank).toBe(1);
    expect(loadLocalLeaderboard()['icab-accounting-sample']).toHaveLength(0);
    expect(loadLocalExamLeaderboards()['custom-exam-123']).toHaveLength(1);
  });

  it('supports same-origin /api/leaderboard base, anonymous tokens, server reviewExam, and does not write local cache on below-threshold', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          token: 'anon-token-999',
          anonymous: true,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          status: 'ineligible',
          mode: 'online',
          message: 'Anonymous practice graded server-side.',
          earnedMarks: 15,
          totalMarks: 21,
          percentage: 71.43,
          reviewExam: TEST_CA_EXAM,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          status: 'below-threshold',
          mode: 'online',
          earnedMarks: 2,
          totalMarks: 21,
          percentage: 9.52,
          reviewExam: TEST_CA_EXAM,
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    // Same-origin '/api/leaderboard' resolves apiBase === '' -> '/api/attempts/start'
    const anonToken = await startServerAttempt(
      {
        examId: 'cloud-exam-1',
        examKind: 'custom',
        durationMinutes: 60,
        anonymous: true,
      },
      '/api/leaderboard',
    );
    expect(anonToken).toBe('anon-token-999');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/attempts/start');
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toMatchObject({
      examId: 'cloud-exam-1',
      anonymous: true,
    });

    // Anonymous cloud submission receives reviewExam + server marks
    const anonSubmit = await submitLeaderboardScore(
      {
        examId: 'cloud-exam-1',
        examKind: 'custom',
        serverAttemptToken: anonToken!,
        answers: { 2: { kind: 'single-choice', selectedIndex: 1 } },
        timeTakenSeconds: 300,
        submittedAt: 5000,
        anonymous: true,
        requireServerGrading: true,
      },
      '/api/leaderboard',
    );
    expect(fetchMock.mock.calls[1][0]).toBe('/api/attempts/submit');
    expect(anonSubmit.status).toBe('ineligible');
    expect(anonSubmit.earnedMarks).toBe(15);
    expect(anonSubmit.percentage).toBe(71.43);
    expect(anonSubmit.reviewExam?.examTitle).toBe(TEST_CA_EXAM.examTitle);
    expect(loadLocalExamLeaderboards()['cloud-exam-1']).toBeUndefined();

    // Named attempt where client thought 80% but server grades below-threshold:
    // MUST NOT write stale client score into local leaderboard cache!
    const belowRes = await submitLeaderboardScore(
      {
        courseSlug: 'icab-accounting-sample',
        studentName: 'Sifat Ahmed',
        serverAttemptToken: 'tok-low',
        answers: {},
        earnedMarks: 80,
        totalMarks: 100,
        percentage: 80,
        timeTakenSeconds: 600,
        submittedAt: 6000,
      },
      '/api/leaderboard',
    );
    expect(belowRes.status).toBe('below-threshold');
    expect(belowRes.earnedMarks).toBe(2);
    expect(belowRes.reviewExam?.examTitle).toBe(TEST_CA_EXAM.examTitle);
    expect(loadLocalLeaderboard()['icab-accounting-sample']).toHaveLength(0);
    expect(loadLocalExamLeaderboards()['icab-accounting-sample']).toBeUndefined();
  });

  it('uses computeCourseLeaderboard for local multi-exam course aggregation without overwriting cumulative marks', async () => {
    // Submit first official exam under Accounting
    await submitLeaderboardScore({
      examId: 'icab-accounting-sample',
      courseSlug: 'icab-accounting-sample',
      examKind: 'official',
      isOfficial: true,
      examTitle: 'Accounting Paper 1',
      studentName: 'Nadia Islam',
      earnedMarks: 80,
      totalMarks: 100,
      percentage: 80,
      timeTakenSeconds: 1000,
      submittedAt: 1000,
    });

    // Submit second official exam under Accounting -> should SUM to 150 / 200, NOT overwrite with 70!
    await submitLeaderboardScore({
      examId: 'icab-accounting-paper-2',
      courseSlug: 'icab-accounting-sample',
      examKind: 'official',
      isOfficial: true,
      examTitle: 'Accounting Paper 2',
      studentName: 'Nadia Islam',
      earnedMarks: 70,
      totalMarks: 100,
      percentage: 70,
      timeTakenSeconds: 900,
      submittedAt: 2000,
    });

    const accBoard = loadLocalLeaderboard()['icab-accounting-sample'];
    expect(accBoard).toHaveLength(1);
    expect(accBoard[0]).toMatchObject({
      studentName: 'Nadia Islam',
      earnedMarks: 150,
      totalMarks: 200,
      averagePercentage: 75,
      examsCompleted: 2,
      totalOfficialExams: 2,
      timeTakenSeconds: 1900,
    });
  });

  it('caches snapshot + definitions from POST /api/attempts/submit and supports AbortSignal', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ok: true,
        status: 'updated',
        courseDefinitions: [
          {
            slug: 'icab-accounting-sample',
            courseName: 'Accounting',
            shortLabel: 'Accounting',
            subject: 'Accounting',
            totalMarks: 100,
          },
        ],
        examDefinitions: [
          {
            examId: 'icab-accounting-sample',
            courseSlug: 'icab-accounting-sample',
            title: 'Accounting Sample',
            subject: 'Accounting',
            totalMarks: 100,
            examKind: 'official',
            isOfficial: true,
          },
        ],
        courses: {
          'icab-accounting-sample': [
            {
              courseSlug: 'icab-accounting-sample',
              studentKey: 'name:sifatahmed',
              studentName: 'Sifat Ahmed',
              earnedMarks: 88,
              totalMarks: 100,
              percentage: 88,
              timeTakenSeconds: 800,
              submittedAt: 2000,
            },
          ],
        },
        exams: {
          'icab-accounting-sample': [
            {
              examId: 'icab-accounting-sample',
              courseSlug: 'icab-accounting-sample',
              studentKey: 'name:sifatahmed',
              studentName: 'Sifat Ahmed',
              earnedMarks: 88,
              totalMarks: 100,
              percentage: 88,
              timeTakenSeconds: 800,
              submittedAt: 2000,
            },
          ],
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await submitLeaderboardScore(
      {
        courseSlug: 'icab-accounting-sample',
        studentName: 'Sifat Ahmed',
        serverAttemptToken: 'tok-snap',
        answers: {},
        earnedMarks: 88,
        totalMarks: 100,
        percentage: 88,
        timeTakenSeconds: 800,
        submittedAt: 2000,
      },
      'https://example.test/api/leaderboard',
    );

    const snapshot = getCachedLeaderboardSnapshot();
    expect(snapshot?.mode).toBe('online');
    expect(snapshot?.data['icab-accounting-sample'][0].earnedMarks).toBe(88);
    expect(snapshot?.courseDefinitions).toHaveLength(1);
    expect(snapshot?.examDefinitions).toHaveLength(1);

    // Aborted fetch returns cleanly without error banner
    const controller = new AbortController();
    controller.abort();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')),
    );
    const abortedRes = await fetchLeaderboard(
      'https://example.test/api/leaderboard',
      { signal: controller.signal, forceRefresh: true },
    );
    expect(abortedRes.aborted).toBe(true);
    expect(abortedRes.error).toBeUndefined();
  });
});
