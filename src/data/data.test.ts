import { describe, expect, it } from 'vitest';
import customExamExampleRaw from '../../examples/custom-exam.example.json?raw';
import { parseExamJson, stripAnswerSecrets, validateExamData } from '../domain/parser';
import { scoreAttempt } from '../domain/scoring';
import type { ProFormaRow } from '../domain/types';
import { TEST_CA_EXAM } from '../test/fixtures';
import { CA_EXAMS, createCAExamRegistry, getCAExams, loadCAExam } from './caExams';
import {
  EXTRACTION_PROMPT,
  EXTRACTION_PROMPT_AI_ANSWERS,
  EXTRACTION_PROMPT_WITH_ANSWERS,
} from './extractionPrompt';

const FORBIDDEN_ATTEMPT_KEYS = new Set([
  'correctIndex',
  'correctIndices',
  'correctValue',
  'tolerance',
  'explanation',
]);

function findLeakedSecretPaths(value: unknown, path = 'root'): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, idx) => findLeakedSecretPaths(item, `${path}[${idx}]`));
  }
  if (value !== null && typeof value === 'object') {
    const leaks: string[] = [];
    for (const [key, child] of Object.entries(value)) {
      const childPath = `${path}.${key}`;
      if (FORBIDDEN_ATTEMPT_KEYS.has(key)) {
        leaks.push(childPath);
      }
      leaks.push(...findLeakedSecretPaths(child, childPath));
    }
    return leaks;
  }
  return [];
}

function isInteractiveProFormaRow(
  row: ProFormaRow,
): row is Exclude<ProFormaRow, { kind: 'section-header' } | { kind: 'note' }> {
  return row.kind !== 'section-header' && row.kind !== 'note';
}

describe('EXTRACTION_PROMPT', () => {
  it('documents the CA Exam Engine schema, all 6 question kinds, strict numbers, and inline markup', () => {
    expect(EXTRACTION_PROMPT).toContain('examTitle');
    expect(EXTRACTION_PROMPT).toContain('durationMinutes');
    expect(EXTRACTION_PROMPT).toContain('passPercentage');
    expect(EXTRACTION_PROMPT).toContain('keyStatus');
    expect(EXTRACTION_PROMPT).toContain('exhibits');
    expect(EXTRACTION_PROMPT).toContain('proForma');
    expect(EXTRACTION_PROMPT).toContain('single-choice');
    expect(EXTRACTION_PROMPT).toContain('multiple-response');
    expect(EXTRACTION_PROMPT).toContain('multi-part');
    expect(EXTRACTION_PROMPT).toContain('select-blank');
    expect(EXTRACTION_PROMPT).toContain('numeric');
    expect(EXTRACTION_PROMPT).toContain('scenario');
    expect(EXTRACTION_PROMPT).toContain('correctIndices');
    expect(EXTRACTION_PROMPT).toContain('correctValue');
    expect(EXTRACTION_PROMPT).toContain('__underline__');
    expect(EXTRACTION_PROMPT).toContain('**bold**');
    expect(EXTRACTION_PROMPT).toContain('*italic*');

    expect(EXTRACTION_PROMPT).not.toContain('negativeMark');
    expect(EXTRACTION_PROMPT).not.toContain('passageId');
  });

  it('provides dedicated Gemini prompts for AI-solved exams and official-answer-sheet exams with ICAB 2025 & question-bank curation rules', () => {
    for (const prompt of [EXTRACTION_PROMPT_AI_ANSWERS, EXTRACTION_PROMPT_WITH_ANSWERS]) {
      expect(prompt).toContain('Google Gemini');
      expect(prompt).toContain('ICAEW, Kaplan, BPP');
      expect(prompt).toContain('moderately hard');
      expect(prompt).toContain('complex');
      expect(prompt).toContain('40+ short questions');
      expect(prompt).toContain('Statement of Financial Position');
      expect(prompt).toContain('CRITICAL NUMBER-PRESERVATION RULE');
      expect(prompt).toContain('Public Financial Management');
      expect(prompt).toContain('Income Tax Act 2023');
      expect(prompt).toContain('Customs Act 2023');
      expect(prompt).toContain('Companies Act 1994');
      expect(prompt).toContain('Negotiable Instruments Act 1881');
      expect(prompt).toContain('Building Information Systems');
      expect(prompt).toContain('OPTIONAL USER OVERRIDES');
    }

    expect(EXTRACTION_PROMPT_AI_ANSWERS).toContain('"keyStatus": "unofficial-ai"');
    expect(EXTRACTION_PROMPT_AI_ANSWERS).toContain('"Law" — 100 marks, 60 min');
    expect(EXTRACTION_PROMPT_AI_ANSWERS).toContain('50 Short Questions × 2 marks = 100 marks');
    expect(EXTRACTION_PROMPT_WITH_ANSWERS).toContain('official answer sheet');
    expect(EXTRACTION_PROMPT_WITH_ANSWERS).toContain('"keyStatus": "official"');
    expect(EXTRACTION_PROMPT_WITH_ANSWERS).toContain('[ICAB 2025 Synthesis]');
  });

  it('validates examples/custom-exam.example.json covering all 6 question kinds', () => {
    const parsed = parseExamJson(customExamExampleRaw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const kinds = new Set(parsed.exam.questions.map((q) => q.kind));
    expect(kinds).toEqual(
      new Set([
        'scenario',
        'single-choice',
        'multiple-response',
        'multi-part',
        'select-blank',
        'numeric',
      ]),
    );
  });
});

describe('CA Exam Registry & Sample Papers', () => {
  it('exposes all 6 ICAB Certificate Level sample papers via CA_EXAMS and getCAExams()', () => {
    const exams = getCAExams();
    expect(exams).toBe(CA_EXAMS);
    expect(exams.map((e) => e.slug)).toEqual([
      'icab-assurance-sample',
      'icab-business-and-finance-sample',
      'icab-information-technology-sample',
      'icab-business-law-sample',
      'icab-management-information-sample',
      'icab-principles-of-taxation-sample',
    ]);
  });

  it('loads, validates, allocates official paper marks, and isolates secrets for every ICAB sample paper', async () => {
    const exams = getCAExams();
    expect(exams).toHaveLength(6);

    const expectedMarksBySlug: Record<string, number> = {
      'icab-assurance-sample': 100,
      'icab-business-and-finance-sample': 100,
      'icab-information-technology-sample': 50,
      'icab-business-law-sample': 94,
      'icab-management-information-sample': 100,
      'icab-principles-of-taxation-sample': 100,
    };

    for (const meta of exams) {
      const loaded = await loadCAExam(meta.slug);
      expect(loaded.ok, `${meta.slug} failed loadCAExam`).toBe(true);
      if (!loaded.ok) continue;

      const revalidated = validateExamData(loaded.exam);
      expect(revalidated.ok).toBe(true);

      const reparsed = parseExamJson(JSON.stringify(loaded.exam));
      expect(reparsed.ok).toBe(true);

      const { exam } = loaded;
      const expectedTotalMarks = expectedMarksBySlug[meta.slug];
      const expectedDurationMinutes =
        meta.slug === 'icab-information-technology-sample' ||
        meta.slug === 'icab-business-law-sample'
          ? 60
          : 90;
      const totalMarks = exam.questions.reduce((sum, q) => sum + q.marks, 0);
      expect(totalMarks).toBe(expectedTotalMarks);
      expect(exam.durationMinutes).toBe(expectedDurationMinutes);
      expect(exam.keyStatus).toBe('unofficial-ai');
      expect(exam.passPercentage).toBe(50);

      expect(meta.label).toBe(exam.examTitle);
      expect(meta.questionCount).toBe(exam.questions.length);
      expect(meta.totalMarks).toBe(expectedTotalMarks);
      expect(meta.durationMinutes).toBe(expectedDurationMinutes);
      expect(meta.keyStatus).toBe(exam.keyStatus);

      const emptyScore = scoreAttempt(exam, {});
      expect(emptyScore.totalMarks).toBe(expectedTotalMarks);

      const attemptExam = stripAnswerSecrets(exam);
      expect(findLeakedSecretPaths(attemptExam)).toEqual([]);

      // Ensure multiple-response questions expose requiredSelections after stripping
      exam.questions.forEach((q, idx) => {
        const attemptQ = attemptExam.questions[idx];
        if (q.kind === 'multiple-response' && attemptQ.kind === 'multiple-response') {
          expect(attemptQ.requiredSelections).toBe(q.correctIndices.length);
        }
      });
    }
  });

  it('verifies BTF Level 1 has 50 questions × 2 marks = 100', async () => {
    const loaded = await loadCAExam('icab-business-and-finance-sample');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;

    const { exam } = loaded;
    expect(exam.examTitle).toBe('BTF Level 1');
    expect(exam.questions).toHaveLength(50);
    for (const q of exam.questions) {
      expect(q.marks).toBe(2);
    }
    expect(exam.questions.reduce((sum, q) => sum + q.marks, 0)).toBe(100);
  });

  it('verifies Information Technology Introductory Exam has 50 questions × 1 mark = 50', async () => {
    const loaded = await loadCAExam('icab-information-technology-sample');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;

    const { exam } = loaded;
    expect(exam.questions).toHaveLength(50);
    for (const q of exam.questions) {
      expect(q.marks).toBe(1);
      expect(q.question).not.toMatch(/is\s*\/\s*are/i);
    }
    expect(exam.questions.reduce((sum, q) => sum + q.marks, 0)).toBe(50);

    const q9 = exam.questions.find((q) => q.id === 9);
    expect(q9?.kind).toBe('multiple-response');
    if (q9?.kind === 'multiple-response') {
      expect(q9.correctIndices).toEqual([1, 2]);
      expect(q9.question).toContain('**two**');
    }

    const q35 = exam.questions.find((q) => q.id === 35);
    expect(q35?.kind).toBe('multiple-response');
    if (q35?.kind === 'multiple-response') {
      expect(q35.correctIndices).toEqual([1, 2]);
      expect(q35.question).toContain('**two**');
    }

    const q39 = exam.questions.find((q) => q.id === 39);
    expect(q39?.kind).toBe('single-choice');
    if (q39?.kind === 'single-choice') {
      expect(q39.correctIndex).toBe(4);
      expect(q39.question).toBe(
        'Which of the following is not considered a challenge for implementing ERP in Bangladesh?',
      );
    }
  });

  it('verifies Assurance Level 1 has 50 questions × 2 marks = 100', async () => {
    const loaded = await loadCAExam('icab-assurance-sample');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;

    const { exam } = loaded;
    expect(exam.questions).toHaveLength(50);
    for (const q of exam.questions) {
      expect(q.marks).toBe(2);
    }
    expect(exam.questions.reduce((sum, q) => sum + q.marks, 0)).toBe(100);
  });

  it('verifies ICAB Management Information Sample Paper structure (20m scenario Q1 + 32 × 2.5m Section B = 100)', async () => {
    const loaded = await loadCAExam('icab-management-information-sample');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;

    const { exam } = loaded;
    expect(exam.questions).toHaveLength(33);

    const q1 = exam.questions[0];
    expect(q1.id).toBe(1);
    expect(q1.kind).toBe('scenario');
    expect(q1.marks).toBe(20);
    if (q1.kind === 'scenario') {
      expect(q1.exhibits).toHaveLength(1);
      const interactiveRows = q1.proForma.rows.filter(isInteractiveProFormaRow);
      expect(interactiveRows).toHaveLength(15);
      const rowMarksSum = interactiveRows.reduce((sum, row) => sum + (row.marks ?? 0), 0);
      expect(rowMarksSum).toBe(20);
    }

    const sectionB = exam.questions.slice(1);
    expect(sectionB).toHaveLength(32);
    for (const q of sectionB) {
      expect(q.marks).toBe(2.5);
    }
    expect(sectionB.reduce((sum, q) => sum + q.marks, 0)).toBe(80);
  });

  it('verifies ICAB Principles of Taxation Sample Paper structure (Q1 10m + Q2 10m multi-part + 40 × 2m = 100)', async () => {
    const loaded = await loadCAExam('icab-principles-of-taxation-sample');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;

    const { exam } = loaded;
    expect(exam.questions).toHaveLength(42);
    expect(exam.questions[0].kind).toBe('multi-part');
    expect(exam.questions[0].marks).toBe(10);
    expect(exam.questions[1].kind).toBe('multi-part');
    expect(exam.questions[1].marks).toBe(10);

    const objective = exam.questions.slice(2);
    expect(objective).toHaveLength(40);
    for (const q of objective) {
      expect(q.marks).toBe(2);
    }
    expect(exam.questions.reduce((sum, q) => sum + q.marks, 0)).toBe(100);
  });

  it('verifies ICAB Business Law Sample Paper has 47 questions × 2 marks = 94', async () => {
    const loaded = await loadCAExam('icab-business-law-sample');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;

    const { exam } = loaded;
    expect(loaded.exam.durationMinutes).toBe(60);
    expect(exam.questions).toHaveLength(47);
    for (const q of exam.questions) {
      expect(q.marks).toBe(2);
    }
    expect(exam.questions.reduce((sum, q) => sum + q.marks, 0)).toBe(94);
  });

  it('sorts by CA subject order, falls back cleanly for unknown slugs, and handles errors', async () => {
    const validRaw = JSON.stringify(TEST_CA_EXAM);
    const registry = createCAExamRegistry({
      './exams/tax-sample.json': async () => validRaw,
      './exams/icab-information-technology-sample.json': async () => validRaw,
      './exams/custom-ca-mock.json': async () => ({ default: TEST_CA_EXAM }),
      './exams/icab-assurance-sample.json': async () => validRaw,
      './exams/broken-json.json': async () => '{ invalid json',
      './exams/law-sample.json': async () => validRaw,
      './exams/icab-business-and-finance-sample.json': async () => validRaw,
    });

    expect(registry.exams.map((e) => e.slug)).toEqual([
      'icab-assurance-sample',
      'icab-business-and-finance-sample',
      'icab-information-technology-sample',
      'law-sample',
      'tax-sample',
      'broken-json',
      'custom-ca-mock',
    ]);

    expect(registry.exams[0]).toEqual({
      slug: 'icab-assurance-sample',
      label: 'Assurance Level 1',
      subjectGroup: 'Assurance',
      subjects: ['Assurance'],
      questionCount: 50,
      totalMarks: 100,
      durationMinutes: 90,
      exhibitCount: 0,
      keyStatus: 'unofficial-ai',
    });

    const customMeta = registry.exams.find((e) => e.slug === 'custom-ca-mock');
    expect(customMeta).toEqual({
      slug: 'custom-ca-mock',
      label: 'Custom CA Mock',
      subjectGroup: 'Other',
      subjects: ['Other'],
    });

    const loadedCustom = await registry.loadCAExam('custom-ca-mock');
    expect(loadedCustom.ok).toBe(true);

    const invalid = await registry.loadCAExam('broken-json');
    expect(invalid.ok).toBe(false);

    const missing = await registry.loadCAExam('nonexistent-exam');
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.issues[0].message).toMatch(/not found/i);
    }
  });

  it('infers subject groups accurately (law before business, word-boundary it/mi) and caches parsed exams', async () => {
    let loadCalls = 0;
    const validRaw = JSON.stringify(TEST_CA_EXAM);
    const registry = createCAExamRegistry({
      './exams/icab-business-law-2.json': async () => {
        loadCalls += 1;
        return validRaw;
      },
      './exams/audit-practice.json': async () => validRaw,
      './exams/preliminary-mock.json': async () => validRaw,
      './exams/ca-it-mock.json': async () => validRaw,
      './exams/ca-mi-mock.json': async () => validRaw,
    });

    const bySlug = new Map(registry.exams.map((e) => [e.slug, e.subjectGroup]));
    expect(bySlug.get('icab-business-law-2')).toBe('Law');
    expect(bySlug.get('audit-practice')).toBe('Other');
    expect(bySlug.get('preliminary-mock')).toBe('Other');
    expect(bySlug.get('ca-it-mock')).toBe('Information Technology');
    expect(bySlug.get('ca-mi-mock')).toBe('Management Information');

    const first = await registry.loadCAExam('icab-business-law-2');
    const second = await registry.loadCAExam('icab-business-law-2');
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(loadCalls).toBe(1);
  });
});
