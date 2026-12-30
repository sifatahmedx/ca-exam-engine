import { describe, expect, it } from 'vitest';
import { TEST_CA_EXAM } from '../test/fixtures';
import { buildRetryExam, scoreAttempt } from './scoring';
import type { AnswerValue, Exam } from './types';

describe('scoreAttempt', () => {
  it('scores all 6 question kinds with partial credit, accuracy, and subject/section breakdowns', () => {
    const answers: Record<number, AnswerValue> = {
      // Q1 scenario (10 marks): r-dep (3) right, r-dir (3) wrong, r-end (4) right => 7/10 partial
      1: {
        kind: 'scenario',
        rows: {
          'r-dep': { kind: 'numeric', raw: '100000' },
          'r-dir': { kind: 'dropdown', selectedIndex: 1 },
          'r-end': { kind: 'total', raw: '250000' },
        },
      },
      // Q2 single-choice (2 marks): correct => 2/2
      2: { kind: 'single-choice', selectedIndex: 1 },
      // Q3 multiple-response (2 marks, correctIndices: [0, 2]): 1 right + 1 wrong => 1/2 partial
      3: { kind: 'multiple-response', selectedIndices: [0, 1] },
      // Q4 multi-part (3 marks: 1 + 2): part a wrong, part b right => 2/3 partial
      4: {
        kind: 'multi-part',
        parts: {
          a: { kind: 'single-choice', selectedIndex: 1 },
          b: { kind: 'numeric', raw: '45000' },
        },
      },
      // Q5 select-blank (2 marks): 1 of 2 blanks right => 1/2 partial
      5: {
        kind: 'select-blank',
        blanks: { b1: 0, b2: 0 },
      },
      // Q6 numeric (2 marks): unanswered
    };

    const result = scoreAttempt(TEST_CA_EXAM, answers);

    // Earned: 7 + 2 + 1 + 2 + 1 + 0 = 13 out of 21 marks
    expect(result.earnedMarks).toBe(13);
    expect(result.totalMarks).toBe(21);
    expect(result.percentage).toBe(61.9);
    expect(result.passPercentage).toBe(50);
    expect(result.passed).toBe(true);

    expect(result.correct).toBe(1); // Q2
    expect(result.partial).toBe(4); // Q1, Q3, Q4, Q5
    expect(result.wrong).toBe(0);
    expect(result.unanswered).toBe(1); // Q6
    expect(result.attempted).toBe(5);
    expect(result.totalQuestions).toBe(6);

    // Attempted max marks = 21 - 2 = 19; accuracy = round2((13 / 19) * 100) = 68.42
    expect(result.accuracy).toBe(68.42);

    // Subject appearance order: Accounting, BTF, Assurance, Taxation
    expect(result.bySubject.map((s) => s.name)).toEqual([
      'Accounting',
      'Business, Technology & Finance',
      'Assurance',
      'Principles of Taxation',
    ]);
    expect(result.bySubject[0]).toEqual({
      name: 'Accounting',
      earnedMarks: 11,
      totalMarks: 15,
      percentage: 73.33,
      correct: 1,
      partial: 2,
      wrong: 0,
      unanswered: 0,
      attempted: 3,
      totalQuestions: 3,
      accuracy: 73.33,
    });
    expect(result.bySubject[3].accuracy).toBeNull();

    // Sections
    expect(result.bySection.map((s) => s.name)).toEqual([
      'Section A: Scenario',
      'Section B: Short Questions',
    ]);
    expect(result.bySection[0].earnedMarks).toBe(7);
    expect(result.bySection[1].earnedMarks).toBe(6);
  });

  it('deduplicates and caps multiple-response selections to correctIndices.length', () => {
    const exam: Exam = {
      examTitle: 'Multi-Response Cap Test',
      durationMinutes: 10,
      questions: [
        {
          id: 1,
          subject: 'Law',
          marks: 3,
          kind: 'multiple-response',
          question: 'Pick 2',
          options: ['A', 'B', 'C', 'D'],
          correctIndices: [1, 3],
        },
      ],
    };

    // Picking all 4 options [0, 1, 2, 3] caps to first 2 unique [0, 1] -> only 1 right -> 1.5 marks
    const capped = scoreAttempt(exam, {
      1: { kind: 'multiple-response', selectedIndices: [0, 0, 1, 2, 3] },
    });
    expect(capped.earnedMarks).toBe(1.5);
    expect(capped.questionScores[1].status).toBe('partial');
  });

  it('scores scenario dropdown-numeric rows 50/50 and splits unmarked rows by cell count', () => {
    const exam: Exam = {
      examTitle: 'Scenario Cell Split Test',
      durationMinutes: 20,
      questions: [
        {
          id: 1,
          subject: 'Accounting',
          marks: 6,
          kind: 'scenario',
          question: 'Scenario without row marks',
          exhibits: [{ id: 'e1', text: 'Data' }],
          proForma: {
            title: 'Statement',
            rows: [
              { id: 'h1', kind: 'section-header', label: 'Operating' },
              {
                id: 'r1',
                kind: 'dropdown-numeric',
                label: 'Adjustment',
                options: ['Add', 'Less'],
                correctIndex: 0,
                correctValue: 1000,
              }, // 2 cells
              {
                id: 'r2',
                kind: 'subtotal',
                label: 'Subtotal',
                correctValue: 5000,
              }, // 1 cell -> total 3 cells => 2 marks per cell
            ],
          },
        },
      ],
    };

    // r1 dropdown right (2 marks), r1 numeric wrong (0 marks), r2 wrong (0 marks) => 2/6
    const res = scoreAttempt(exam, {
      1: {
        kind: 'scenario',
        rows: {
          r1: { kind: 'dropdown-numeric', selectedIndex: 0, raw: '999' },
          r2: { kind: 'subtotal', raw: '4000' },
        },
      },
    });

    expect(res.earnedMarks).toBe(2);
    expect(res.questionScores[1].status).toBe('partial');
    expect(res.questionScores[1].rows?.[0].earnedMarks).toBe(2);
    expect(res.questionScores[1].rows?.[0].maxMarks).toBe(4);
    expect(res.questionScores[1].rows?.[0].dropdownCorrect).toBe(true);
    expect(res.questionScores[1].rows?.[0].numericCorrect).toBe(false);
  });

  it('grades invalid numeric input as attempted and wrong, and handles unsectioned exams', () => {
    const exam: Exam = {
      examTitle: 'Unsectioned Numeric',
      durationMinutes: 15,
      passPercentage: 60,
      questions: [
        {
          id: 1,
          subject: 'Accounting',
          marks: 2,
          kind: 'numeric',
          question: 'Enter value',
          correctValue: 220000,
          tolerance: 100,
        },
        {
          id: 2,
          subject: 'Accounting',
          marks: 2,
          kind: 'select-blank',
          question: '3 blanks',
          template: '{{a}} {{b}} {{c}}',
          blanks: [
            { id: 'a', options: ['1', '2'], correctIndex: 0 },
            { id: 'b', options: ['1', '2'], correctIndex: 0 },
            { id: 'c', options: ['1', '2'], correctIndex: 0 },
          ],
        },
      ],
    };

    // Formatted with comma -> invalid -> attempted & wrong; all 3 blanks right -> exact 2 marks
    const res = scoreAttempt(
      exam,
      {
        1: { kind: 'numeric', raw: '220,000' },
        2: { kind: 'select-blank', blanks: { a: 0, b: 0, c: 0 } },
      },
      50, // passPercentage override
    );

    expect(res.earnedMarks).toBe(2);
    expect(res.percentage).toBe(50);
    expect(res.passPercentage).toBe(50);
    expect(res.passed).toBe(true);
    expect(res.wrong).toBe(1);
    expect(res.correct).toBe(1);
    expect(res.bySection).toEqual([]);
  });

  it('guards dynamic blank/part/row ID lookups with Object.hasOwn against prototype keys', () => {
    const prototypeIdExam: Exam = {
      examTitle: 'Prototype Lookup Safety',
      durationMinutes: 10,
      questions: [
        {
          id: 1,
          subject: 'Law',
          marks: 2,
          kind: 'select-blank',
          question: 'Blanks',
          template: '{{toString}}',
          blanks: [{ id: 'toString', options: ['A', 'B'], correctIndex: 0 }],
        },
        {
          id: 2,
          subject: 'Law',
          marks: 2,
          kind: 'multi-part',
          question: 'Parts',
          parts: [{ id: 'constructor', kind: 'numeric', correctValue: 42 }],
        },
        {
          id: 3,
          subject: 'Accounting',
          marks: 2,
          kind: 'scenario',
          question: 'Scenario',
          exhibits: [{ id: 'e1', text: 'Note' }],
          proForma: {
            title: 'Statement',
            rows: [{ id: 'valueOf', kind: 'numeric', label: 'Row', correctValue: 100 }],
          },
        },
      ],
    };

    const res = scoreAttempt(prototypeIdExam, {
      1: { kind: 'select-blank', blanks: {} },
      2: { kind: 'multi-part', parts: {} },
      3: { kind: 'scenario', rows: {} },
    });

    expect(res.earnedMarks).toBe(0);
    expect(res.unanswered).toBe(3);
  });
});

describe('buildRetryExam', () => {
  it('retains wrong, partial, and unanswered questions, referenced exhibits, and proportional duration', () => {
    const answers: Record<number, AnswerValue> = {
      // Q1 (10m) unanswered -> kept (references ex-sofp)
      // Q2 (2m) correct -> dropped
      2: { kind: 'single-choice', selectedIndex: 1 },
      // Q3 (2m) partial -> kept
      3: { kind: 'multiple-response', selectedIndices: [0, 1] },
      // Q4 (3m) correct -> dropped
      4: {
        kind: 'multi-part',
        parts: {
          a: { kind: 'single-choice', selectedIndex: 0 },
          b: { kind: 'numeric', raw: '45000' },
        },
      },
      // Q5 (2m) correct -> dropped
      5: { kind: 'select-blank', blanks: { b1: 0, b2: 1 } },
      // Q6 (2m) wrong -> kept
      6: { kind: 'numeric', raw: '123' },
    };

    // Kept marks = 10 + 2 + 2 = 14 / 21 => round(60 * 14 / 21) = 40
    const retry = buildRetryExam(TEST_CA_EXAM, answers, 60);
    expect(retry).not.toBeNull();
    if (!retry) return;

    expect(retry.questions.map((q) => q.id)).toEqual([1, 3, 6]);
    expect(retry.exhibits?.map((e) => e.id)).toEqual(['ex-sofp']);
    expect(retry.durationMinutes).toBe(40);
    expect(retry.examTitle).toBe(`${TEST_CA_EXAM.examTitle} (Retry)`);
  });

  it('prunes unreferenced exhibits and enforces minimum 1-minute duration', () => {
    const answers: Record<number, AnswerValue> = {
      // Q1 (10m) fully correct -> ex-sofp should be pruned
      1: {
        kind: 'scenario',
        rows: {
          'r-dep': { kind: 'numeric', raw: '100000' },
          'r-dir': { kind: 'dropdown', selectedIndex: 0 },
          'r-end': { kind: 'total', raw: '250000' },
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
      5: { kind: 'select-blank', blanks: { b1: 0, b2: 1 } },
      // Only Q6 (2m) left unanswered
    };

    const retry = buildRetryExam(TEST_CA_EXAM, answers, 2);
    expect(retry).not.toBeNull();
    expect(retry?.questions.map((q) => q.id)).toEqual([6]);
    expect(retry?.exhibits).toBeUndefined();
    expect(retry?.durationMinutes).toBe(1);
  });

  it('returns null when every question is answered correctly', () => {
    const perfect: Record<number, AnswerValue> = {
      1: {
        kind: 'scenario',
        rows: {
          'r-dep': { kind: 'numeric', raw: '100000' },
          'r-dir': { kind: 'dropdown', selectedIndex: 0 },
          'r-end': { kind: 'total', raw: '250000' },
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
      5: { kind: 'select-blank', blanks: { b1: 0, b2: 1 } },
      6: { kind: 'numeric', raw: '330000' },
    };

    expect(buildRetryExam(TEST_CA_EXAM, perfect, 60)).toBeNull();
  });
});
