import { describe, expect, it } from 'vitest';
import {
  compareExamsBySubjectAndSequence,
  compareExamTitles,
  getExamSequenceKey,
} from './examOrder';

describe('examOrder', () => {
  it('orders Final Exam before numbered levels descending regardless of input order', () => {
    const titles = [
      'BTF Level 3',
      'BTF Final Exam',
      'BTF Level 1',
      'BTF Level 2',
    ];
    expect([...titles].sort(compareExamTitles)).toEqual([
      'BTF Final Exam',
      'BTF Level 3',
      'BTF Level 2',
      'BTF Level 1',
    ]);
  });

  it('orders numeric levels beyond 9 numerically descending rather than lexicographically', () => {
    const titles = ['Accounting Level 1', 'Accounting Level 2', 'Accounting Level 10'];
    expect([...titles].sort(compareExamTitles)).toEqual([
      'Accounting Level 10',
      'Accounting Level 2',
      'Accounting Level 1',
    ]);
  });

  it('orders qualitative progression indicators descending (newest/highest first)', () => {
    const itTitles = [
      'Information Technology Introductory Exam',
      'Information Technology Final Exam',
      'Information Technology Intermediate Exam',
    ];
    expect([...itTitles].sort(compareExamTitles)).toEqual([
      'Information Technology Final Exam',
      'Information Technology Intermediate Exam',
      'Information Technology Introductory Exam',
    ]);

    const fullProgression = [
      'Tax Sample Paper',
      'Tax Introductory Exam',
      'Tax Intermediate Exam',
      'Tax Advanced Paper',
      'Tax Pre-Final',
      'Tax Final Exam',
    ];
    expect([...fullProgression].sort(compareExamTitles)).toEqual([
      'Tax Final Exam',
      'Tax Pre-Final',
      'Tax Advanced Paper',
      'Tax Intermediate Exam',
      'Tax Introductory Exam',
      'Tax Sample Paper',
    ]);
  });

  it('parses Roman numerals and ordinals descending', () => {
    expect(['Part I', 'Part III', 'Part II'].sort(compareExamTitles)).toEqual([
      'Part III',
      'Part II',
      'Part I',
    ]);

    expect(['1st Mock', '10th Mock', '2nd Mock'].sort(compareExamTitles)).toEqual([
      '10th Mock',
      '2nd Mock',
      '1st Mock',
    ]);

    expect(['First Paper', 'Third Paper', 'Second Paper'].sort(compareExamTitles)).toEqual([
      'Third Paper',
      'Second Paper',
      'First Paper',
    ]);
  });

  it('avoids false positives on CA domain terms and sorts untagged titles after recognized stages', () => {
    expect(getExamSequenceKey('Accounting Standard Practice')).toEqual({
      stageRank: 0,
      levelNumber: Number.POSITIVE_INFINITY,
    });
    expect(getExamSequenceKey('Pro Forma Workshop')).toEqual({
      stageRank: 0,
      levelNumber: Number.POSITIVE_INFINITY,
    });
    expect(getExamSequenceKey('Double Entry Drill')).toEqual({
      stageRank: 0,
      levelNumber: Number.POSITIVE_INFINITY,
    });
    expect(getExamSequenceKey('IAS 7 Cash Flow Practice')).toEqual({
      stageRank: 0,
      levelNumber: Number.POSITIVE_INFINITY,
    });
    expect(getExamSequenceKey('Audit 50 Marks Drill')).toEqual({
      stageRank: 0,
      levelNumber: Number.POSITIVE_INFINITY,
    });

    expect(
      ['Accounting Standard Practice', 'Accounting Level 1', 'Accounting Final'].sort(
        compareExamTitles,
      ),
    ).toEqual([
      'Accounting Final',
      'Accounting Level 1',
      'Accounting Standard Practice',
    ]);
  });

  it('groups by primary subject alphabetically, then by descending exam sequence', () => {
    const items = [
      { subject: 'Business, Technology & Finance', title: 'BTF Final Exam' },
      { subject: 'Accounting', title: 'Accounting Level 2' },
      { subject: 'Business, Technology & Finance', title: 'BTF Level 2' },
      { subject: 'Accounting', title: 'Accounting Level 1' },
      { title: 'Unassigned Exam' },
      { subject: 'Business, Technology & Finance', title: 'BTF Level 1' },
    ];
    expect([...items].sort(compareExamsBySubjectAndSequence)).toEqual([
      { subject: 'Accounting', title: 'Accounting Level 2' },
      { subject: 'Accounting', title: 'Accounting Level 1' },
      { subject: 'Business, Technology & Finance', title: 'BTF Final Exam' },
      { subject: 'Business, Technology & Finance', title: 'BTF Level 2' },
      { subject: 'Business, Technology & Finance', title: 'BTF Level 1' },
      { title: 'Unassigned Exam' },
    ]);
  });
});
