import { describe, expect, it } from 'vitest';
import { TEST_CA_EXAM } from '../test/fixtures';
import {
  parseExamJson,
  stripAnswerSecrets,
  validateAttemptExamData,
  validateExamData,
} from './parser';

describe('parseExamJson & validateExamData', () => {
  it('parses a full CA Exam covering all 6 question kinds, exhibits, and tables', () => {
    const result = parseExamJson(JSON.stringify(TEST_CA_EXAM));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.exam.examTitle).toBe(TEST_CA_EXAM.examTitle);
    expect(result.exam.passPercentage).toBe(50);
    expect(result.exam.keyStatus).toBe('unofficial-ai');
    expect(result.exam.exhibits).toHaveLength(1);
    expect(result.exam.questions).toHaveLength(6);
  });

  it('strips markdown code fences, coerces numeric string ids, and applies defaults', () => {
    const raw = {
      examTitle: 'Defaults Exam',
      durationMinutes: 30,
      questions: [
        {
          id: '10',
          subject: 'Law',
          kind: 'single-choice',
          question: 'Pick one',
          options: ['Yes', 'No'],
          correctIndex: 0,
        },
        {
          id: 20,
          subject: 'Assurance',
          kind: 'multiple-response',
          question: 'Pick two of six',
          options: ['A', 'B', 'C', 'D', 'E', 'F'],
          correctIndices: [1, 4],
        },
      ],
    };

    const fenced = `\n\`\`\`json\n${JSON.stringify(raw)}\n\`\`\`\n`;
    const result = parseExamJson(fenced);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.exam.passPercentage).toBe(50);
    expect(result.exam.keyStatus).toBeUndefined();
    expect(result.exam.questions[0].id).toBe(10);
    expect(result.exam.questions[0].marks).toBe(1);
    expect(result.exam.questions[1].marks).toBe(1);
  });

  it('caps parsed durationMinutes at 120 minutes maximum', () => {
    const raw = {
      examTitle: 'Overlong Exam',
      durationMinutes: 180,
      questions: [
        {
          id: 1,
          subject: 'Accounting',
          kind: 'single-choice',
          question: 'Pick one',
          options: ['A', 'B'],
          correctIndex: 0,
        },
      ],
    };

    const result = validateExamData(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.exam.durationMinutes).toBe(120);
  });

  it('supports inline exhibits on scenario questions as well as exhibitIds references', () => {
    const exam = {
      examTitle: 'Inline & Multi-Exhibit Scenario',
      durationMinutes: 90,
      exhibits: [
        { id: 'ex-1', title: 'Exhibit A', text: 'Shared note A' },
        { id: 'ex-2', title: 'Exhibit B', text: 'Shared note B' },
      ],
      questions: [
        {
          id: 1,
          subject: 'Accounting',
          kind: 'scenario',
          marks: 20,
          question: 'Prepare cash flows.',
          exhibits: [
            { id: 'inline-1', title: 'SOFP', text: 'Statement of Financial Position' },
          ],
          exhibitIds: ['ex-1', 'ex-2'],
          proForma: {
            title: 'Statement of Cash Flows',
            rows: [
              { id: 'h1', kind: 'section-header', label: 'Operating' },
              {
                id: 'n1',
                kind: 'dropdown-numeric',
                label: 'Profit adjustment',
                options: ['Add', 'Less'],
                correctIndex: 0,
                correctValue: 50000,
              },
            ],
          },
        },
      ],
    };

    const result = validateExamData(exam);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.exam.questions[0].kind).toBe('scenario');
    if (result.exam.questions[0].kind === 'scenario') {
      expect(result.exam.questions[0].exhibits).toHaveLength(1);
      expect(result.exam.questions[0].exhibitIds).toEqual(['ex-1', 'ex-2']);
    }
  });

  it('returns clear syntax issue for malformed JSON or empty input', () => {
    const empty = parseExamJson('   ');
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.issues[0].path).toBe('root');

    const bad = parseExamJson('{ "examTitle": ');
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.issues[0].message).toMatch(/invalid json/i);
  });

  it('validates FinancialTable columns/values, SelectBlank placeholders, and collects all issues', () => {
    const broken = {
      examTitle: ' ',
      durationMinutes: 0,
      passPercentage: 150,
      keyStatus: 'verified',
      exhibits: [{ id: 'e1' }],
      questions: [
        {
          id: 1,
          subject: 'Accounting',
          kind: 'single-choice',
          marks: 0,
          question: 'Bad table and options',
          tables: [
            {
              columns: ['OnlyOne'],
              rows: [{ label: 'Row', values: ['1', '2'], kind: 'line' }],
            },
            {
              columns: ['Item', '2020', '2019'],
              rows: [{ label: 'Mismatch', values: ['100'], kind: 'subtotal' }],
            },
          ],
          options: ['OnlyOne'],
          correctIndex: 2,
          exhibitId: 'missing-exhibit',
        },
        {
          id: 2,
          subject: 'Assurance',
          kind: 'multiple-response',
          question: 'Bad multi-response',
          options: ['A', 'B', 'C'],
          correctIndices: [1, 1],
        },
        {
          id: 3,
          subject: 'Law',
          kind: 'select-blank',
          question: 'Fill blanks',
          template: 'The contract is {{b1}} and {{unknown}}.',
          blanks: [
            { id: 'b1', options: ['valid', 'void'], correctIndex: 0 },
            { id: 'missing', options: ['x', 'y'], correctIndex: 5 },
          ],
        },
        {
          id: 4,
          subject: 'Accounting',
          kind: 'scenario',
          question: 'Scenario without exhibits or interactive rows',
          proForma: {
            title: 'Empty ProForma',
            rows: [{ id: 'sec', kind: 'section-header', label: 'Header only' }],
          },
        },
      ],
    };

    const result = validateExamData(broken);
    expect(result.ok).toBe(false);
    if (result.ok) return;

    const paths = result.issues.map((i) => i.path);
    expect(paths).toContain('examTitle');
    expect(paths).toContain('durationMinutes');
    expect(paths).toContain('passPercentage');
    expect(paths).toContain('keyStatus');
    expect(paths).toContain('exhibits[0]');
    expect(paths).toContain('questions[0].marks');
    expect(paths).toContain('questions[0].tables[0].columns');
    expect(paths).toContain('questions[0].tables[1].rows[0].values');
    expect(paths).toContain('questions[0].options');
    expect(paths).toContain('questions[0].correctIndex');
    expect(paths).toContain('questions[0].exhibitId');
    expect(paths).toContain('questions[1].correctIndices[1]');
    expect(paths).toContain('questions[2].template');
    expect(paths).toContain('questions[2].blanks[1].id');
    expect(paths).toContain('questions[2].blanks[1].correctIndex');
    expect(paths).toContain('questions[3].proForma.rows');
    expect(paths).toContain('questions[3].exhibits');
  });

  it('preserves SQL injection and HTML/script payloads strictly as inert plain strings without throwing', () => {
    const sqliDrop = "'; DROP TABLE custom_exams; --";
    const sqliOr = "1' OR '1'='1";
    const xssPayload = '<script>alert(1)</script>';
    const raw = {
      examTitle: `${sqliDrop} ${xssPayload}`,
      durationMinutes: 60,
      questions: [
        {
          id: 1,
          subject: `${sqliOr} ${xssPayload}`,
          kind: 'single-choice',
          question: `Evaluate ${sqliDrop} and ${xssPayload}`,
          options: [sqliDrop, sqliOr, xssPayload, 'Safe option'],
          correctIndex: 0,
        },
      ],
    };

    const parsed = parseExamJson(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.exam.examTitle).toBe(`${sqliDrop} ${xssPayload}`);
    const q = parsed.exam.questions[0];
    expect(q.subject).toBe(`${sqliOr} ${xssPayload}`);
    expect(q.question).toBe(`Evaluate ${sqliDrop} and ${xssPayload}`);
    if (q.kind === 'single-choice') {
      expect(q.options).toEqual([sqliDrop, sqliOr, xssPayload, 'Safe option']);
    }
  });

  it('rejects examTitle > 160 chars, questions.length > 250, and forbidden prototype identifier keys', () => {
    const overlongTitle = 'A'.repeat(161);
    const tooManyQuestions = Array.from({ length: 251 }, (_, idx) => ({
      id: idx + 1,
      subject: 'Accounting',
      kind: 'single-choice',
      question: `Q${idx + 1}`,
      options: ['A', 'B'],
      correctIndex: 0,
    }));

    const limitCheck = validateExamData({
      examTitle: overlongTitle,
      durationMinutes: 60,
      questions: tooManyQuestions,
    });
    expect(limitCheck.ok).toBe(false);
    if (!limitCheck.ok) {
      const paths = limitCheck.issues.map((i) => i.path);
      expect(paths).toContain('examTitle');
      expect(paths).toContain('questions');
    }

    const forbiddenKeysExam = {
      examTitle: 'Prototype Guard Exam',
      durationMinutes: 60,
      questions: [
        {
          id: 1,
          subject: 'Law',
          kind: 'select-blank',
          question: 'Pick blank',
          template: 'Value {{__proto__}} and {{toString}}.',
          blanks: [
            { id: '__proto__', options: ['A', 'B'], correctIndex: 0 },
            { id: 'toString', options: ['C', 'D'], correctIndex: 1 },
          ],
        },
        {
          id: 2,
          subject: 'Law',
          kind: 'multi-part',
          question: 'Parts',
          parts: [
            {
              id: 'constructor',
              kind: 'single-choice',
              options: ['Yes', 'No'],
              correctIndex: 0,
            },
            {
              id: 'hasOwnProperty',
              kind: 'numeric',
              correctValue: 10,
            },
          ],
        },
        {
          id: 3,
          subject: 'Accounting',
          kind: 'scenario',
          question: 'Scenario',
          exhibits: [{ id: 'ex1', text: 'Note' }],
          proForma: {
            title: 'Statement',
            rows: [
              { id: 'prototype', kind: 'numeric', label: 'Line 1', correctValue: 100 },
              { id: 'valueOf', kind: 'total', label: 'Total', correctValue: 100 },
            ],
          },
        },
      ],
    };

    const protoCheck = validateExamData(forbiddenKeysExam);
    expect(protoCheck.ok).toBe(false);
    if (!protoCheck.ok) {
      const paths = protoCheck.issues.map((i) => i.path);
      expect(paths).toContain('questions[0].blanks[0].id');
      expect(paths).toContain('questions[0].blanks[1].id');
      expect(paths).toContain('questions[1].parts[0].id');
      expect(paths).toContain('questions[1].parts[1].id');
      expect(paths).toContain('questions[2].proForma.rows[0].id');
      expect(paths).toContain('questions[2].proForma.rows[1].id');
    }
  });
});

describe('validateAttemptExamData', () => {
  it('validates secret-stripped AttemptExams across all 6 question kinds and strips any stray secrets', () => {
    const stripped = stripAnswerSecrets(TEST_CA_EXAM);
    const parsed = validateAttemptExamData(stripped);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.exam.questions).toHaveLength(6);

    // Stray secrets on an otherwise valid AttemptExam are stripped cleanly
    const withStraySecret = {
      ...stripped,
      questions: stripped.questions.map((q) => ({
        ...q,
        explanation: 'Should not survive',
        ...(q.kind === 'single-choice' ? { correctIndex: 1 } : {}),
      })),
    };
    const cleaned = validateAttemptExamData(withStraySecret);
    expect(cleaned.ok).toBe(true);
    if (!cleaned.ok) return;
    expect('explanation' in cleaned.exam.questions[1]).toBe(false);
    expect('correctIndex' in cleaned.exam.questions[1]).toBe(false);

    // Invalid requiredSelections fails validation
    const badMulti = {
      ...stripped,
      questions: stripped.questions.map((q) =>
        q.kind === 'multiple-response' ? { ...q, requiredSelections: 99 } : q,
      ),
    };
    const badRes = validateAttemptExamData(badMulti);
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.issues.map((i) => i.path)).toContain('questions[2].requiredSelections');
    }
  });
});

describe('stripAnswerSecrets', () => {
  it('strips answer keys, tolerances, and explanations at every level without mutating source', () => {
    const examWithDeepSecrets = {
      ...TEST_CA_EXAM,
      questions: [
        ...TEST_CA_EXAM.questions,
        {
          id: 7,
          subject: 'Accounting',
          marks: 4,
          kind: 'multi-part' as const,
          question: 'Multi-part with select-blank and numeric',
          explanation: 'Parent explanation',
          parts: [
            {
              id: 'p1',
              kind: 'select-blank' as const,
              template: 'Choose {{b1}}',
              blanks: [{ id: 'b1', options: ['Dr', 'Cr'], correctIndex: 0 }],
              explanation: 'Part 1 explanation',
            },
            {
              id: 'p2',
              kind: 'numeric' as const,
              correctValue: 500,
              tolerance: 5,
              explanation: 'Part 2 explanation',
            },
          ],
        },
        {
          id: 8,
          subject: 'Accounting',
          marks: 4,
          kind: 'scenario' as const,
          question: 'Dropdown numeric scenario',
          exhibits: [{ id: 'ex-inline', text: 'Details' }],
          proForma: {
            title: 'Extract',
            rows: [
              {
                id: 'dn',
                kind: 'dropdown-numeric' as const,
                label: 'Movement',
                options: ['Increase', 'Decrease'],
                correctIndex: 1,
                correctValue: -1000,
                tolerance: 10,
                explanation: 'Row secret',
              },
            ],
          },
        },
      ],
    };

    const safe = stripAnswerSecrets(examWithDeepSecrets);
    expect(safe.questions).toHaveLength(8);

    // Q1 scenario
    const q1 = safe.questions[0];
    expect('explanation' in q1).toBe(false);
    if (q1.kind === 'scenario') {
      for (const row of q1.proForma.rows) {
        expect('correctValue' in row).toBe(false);
        expect('correctIndex' in row).toBe(false);
        expect('tolerance' in row).toBe(false);
        expect('explanation' in row).toBe(false);
      }
    }

    // Q2 single-choice
    const q2 = safe.questions[1];
    expect('correctIndex' in q2).toBe(false);
    expect('explanation' in q2).toBe(false);

    // Q3 multiple-response
    const q3 = safe.questions[2];
    expect('correctIndices' in q3).toBe(false);
    expect('explanation' in q3).toBe(false);
    if (q3.kind === 'multiple-response') {
      expect(q3.requiredSelections).toBe(2);
    }

    // Q4 multi-part
    const q4 = safe.questions[3];
    if (q4.kind === 'multi-part') {
      for (const part of q4.parts) {
        expect('correctIndex' in part).toBe(false);
        expect('correctValue' in part).toBe(false);
        expect('tolerance' in part).toBe(false);
        expect('explanation' in part).toBe(false);
      }
    }

    // Q5 select-blank
    const q5 = safe.questions[4];
    if (q5.kind === 'select-blank') {
      for (const blank of q5.blanks) {
        expect('correctIndex' in blank).toBe(false);
      }
    }

    // Q6 numeric
    const q6 = safe.questions[5];
    expect('correctValue' in q6).toBe(false);
    expect('tolerance' in q6).toBe(false);

    // Q7 multi-part select-blank + numeric
    const q7 = safe.questions[6];
    expect('explanation' in q7).toBe(false);
    if (q7.kind === 'multi-part' && q7.parts[0].kind === 'select-blank') {
      expect('correctIndex' in q7.parts[0].blanks[0]).toBe(false);
      expect('explanation' in q7.parts[0]).toBe(false);
    }

    // Q8 dropdown-numeric
    const q8 = safe.questions[7];
    if (q8.kind === 'scenario') {
      const row = q8.proForma.rows[0];
      expect('correctIndex' in row).toBe(false);
      expect('correctValue' in row).toBe(false);
      expect('tolerance' in row).toBe(false);
      expect('explanation' in row).toBe(false);
    }

    // Source Exam remains completely intact
    const srcQ2 = TEST_CA_EXAM.questions[1];
    if (srcQ2.kind === 'single-choice') {
      expect(srcQ2.correctIndex).toBe(1);
    }
    const srcQ3 = TEST_CA_EXAM.questions[2];
    if (srcQ3.kind === 'multiple-response') {
      expect(srcQ3.correctIndices).toEqual([0, 2]);
    }
  });
});
