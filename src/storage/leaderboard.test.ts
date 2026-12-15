import { beforeEach, describe, expect, it } from 'vitest';
import {
  LEADERBOARD_MIN_PERCENTAGE,
  OFFICIAL_LEADERBOARD_COURSES,
} from '../config/leaderboard';
import {
  loadLocalLeaderboard,
  loadSavedStudentName,
  normalizeStudentName,
  saveStudentName,
  submitLeaderboardScore,
} from './leaderboard';

describe('Leaderboard storage & 33% qualification rules', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('normalizes and persists student names across sessions', () => {
    expect(normalizeStudentName('   Sifat   Ahmed   ')).toBe('Sifat Ahmed');
    saveStudentName('   Sifat   Ahmed  ');
    expect(loadSavedStudentName()).toBe('Sifat Ahmed');
  });

  it('initializes all 7 official ICAB courses cleanly', () => {
    const data = loadLocalLeaderboard();
    expect(OFFICIAL_LEADERBOARD_COURSES).toHaveLength(7);
    for (const course of OFFICIAL_LEADERBOARD_COURSES) {
      expect(data[course.slug]).toEqual([]);
    }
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
});
