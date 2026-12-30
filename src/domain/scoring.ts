import { isNumericWithinTolerance, parseStrictNumeric } from './numeric';
import { cloneExhibit, cloneTable } from './parser';
import type {
  AnswerValue,
  AttemptResult,
  BlankScoreDetail,
  Exam,
  GroupBreakdown,
  ProFormaRow,
  ProFormaRowAnswer,
  ProFormaRowScoreDetail,
  Question,
  QuestionScoreDetail,
  ScoreStatus,
  SelectBlankDef,
  SubPart,
  SubPartAnswer,
  SubPartScoreDetail,
} from './types';

const STATUS_EPSILON = 1e-6;

function roundNumber(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function round4(value: number): number {
  return roundNumber(value, 4);
}

function round2(value: number): number {
  return roundNumber(value, 2);
}

function resolveStatus(
  attempted: boolean,
  earnedMarks: number,
  maxMarks: number,
): ScoreStatus {
  if (!attempted) return 'unanswered';
  if (earnedMarks >= maxMarks - STATUS_EPSILON) return 'correct';
  if (earnedMarks > 0) return 'partial';
  return 'wrong';
}

function distributeWeights(
  items: readonly { marks?: number; cells?: number }[],
  parentMarks: number,
  useCellCountWhenUnspecified = false,
): number[] {
  if (items.length === 0) return [];

  const anySpecified = items.some((item) => item.marks !== undefined);
  if (!anySpecified) {
    if (useCellCountWhenUnspecified) {
      const totalCells = items.reduce((sum, item) => sum + (item.cells ?? 1), 0);
      const perCell = totalCells > 0 ? parentMarks / totalCells : 0;
      return items.map((item) => perCell * (item.cells ?? 1));
    }
    const equal = parentMarks / items.length;
    return items.map(() => equal);
  }

  const allSpecified = items.every((item) => item.marks !== undefined);
  if (allSpecified) {
    const rawSum = items.reduce((sum, item) => sum + (item.marks ?? 0), 0);
    const scale = rawSum > 0 ? parentMarks / rawSum : 0;
    return items.map((item) => (item.marks ?? 0) * scale);
  }

  const specifiedSum = items.reduce((sum, item) => sum + (item.marks ?? 0), 0);
  const unspecifiedCount = items.filter((item) => item.marks === undefined).length;
  const remaining = parentMarks - specifiedSum;
  if (remaining > 0 && unspecifiedCount > 0) {
    const each = remaining / unspecifiedCount;
    return items.map((item) => item.marks ?? each);
  }

  const fallbackWeight = parentMarks / items.length;
  const rawWeights = items.map((item) => item.marks ?? fallbackWeight);
  const rawSum = rawWeights.reduce((a, b) => a + b, 0);
  const scale = rawSum > 0 ? parentMarks / rawSum : 0;
  return rawWeights.map((w) => w * scale);
}

function scoreSelectBlanks(
  blanks: readonly SelectBlankDef[],
  blankAnswers: Record<string, number | null> | undefined,
  maxWeight: number,
): {
  earnedUnrounded: number;
  attempted: boolean;
  details: BlankScoreDetail[];
} {
  const perBlankWeight = blanks.length > 0 ? maxWeight / blanks.length : 0;
  const perBlankMax = round4(perBlankWeight);
  let correctCount = 0;
  let attempted = false;

  const details: BlankScoreDetail[] = blanks.map((blank) => {
    const rawSelected =
      blankAnswers && Object.hasOwn(blankAnswers, blank.id)
        ? blankAnswers[blank.id]
        : undefined;
    const selectedIndex =
      typeof rawSelected === 'number' && Number.isInteger(rawSelected)
        ? rawSelected
        : null;
    const blankAttempted = selectedIndex !== null;
    if (blankAttempted) attempted = true;

    const isCorrect = blankAttempted && selectedIndex === blank.correctIndex;
    if (isCorrect) correctCount += 1;

    const earnedMarks = isCorrect ? perBlankMax : 0;
    return {
      id: blank.id,
      earnedMarks,
      maxMarks: perBlankMax,
      status: resolveStatus(blankAttempted, earnedMarks, perBlankMax),
      selectedIndex,
      correctIndex: blank.correctIndex,
    };
  });

  const earnedUnrounded =
    blanks.length > 0 ? (correctCount / blanks.length) * maxWeight : 0;
  return { earnedUnrounded, attempted, details };
}

function scoreSubPart(
  part: SubPart,
  partAnswer: SubPartAnswer | undefined,
  weight: number,
): {
  earnedUnrounded: number;
  attempted: boolean;
  detail: SubPartScoreDetail;
} {
  const maxMarks = round4(weight);

  if (part.kind === 'single-choice') {
    const rawIdx =
      partAnswer?.kind === 'single-choice' ? partAnswer.selectedIndex : undefined;
    const selectedIndex =
      typeof rawIdx === 'number' && Number.isInteger(rawIdx) ? rawIdx : null;
    const attempted = selectedIndex !== null;
    const isCorrect = attempted && selectedIndex === part.correctIndex;
    const earnedUnrounded = isCorrect ? weight : 0;
    const earnedMarks = round4(earnedUnrounded);

    return {
      earnedUnrounded,
      attempted,
      detail: {
        id: part.id,
        ...(part.label !== undefined ? { label: part.label } : {}),
        kind: 'single-choice',
        earnedMarks,
        maxMarks,
        status: resolveStatus(attempted, earnedMarks, maxMarks),
        selectedIndex,
        correctIndex: part.correctIndex,
      },
    };
  }

  if (part.kind === 'select-blank') {
    const blanksMap =
      partAnswer?.kind === 'select-blank' ? partAnswer.blanks : undefined;
    const { earnedUnrounded, attempted, details } = scoreSelectBlanks(
      part.blanks,
      blanksMap,
      weight,
    );
    const earnedMarks = round4(earnedUnrounded);

    return {
      earnedUnrounded,
      attempted,
      detail: {
        id: part.id,
        ...(part.label !== undefined ? { label: part.label } : {}),
        kind: 'select-blank',
        earnedMarks,
        maxMarks,
        status: resolveStatus(attempted, earnedMarks, maxMarks),
        blanks: details,
      },
    };
  }

  // numeric
  const raw = partAnswer?.kind === 'numeric' ? partAnswer.raw : '';
  const parsed = parseStrictNumeric(raw);
  const attempted = parsed.state !== 'empty';
  const isCorrect = isNumericWithinTolerance(
    raw,
    part.correctValue,
    part.tolerance ?? 0,
  );
  const earnedUnrounded = isCorrect ? weight : 0;
  const earnedMarks = round4(earnedUnrounded);

  return {
    earnedUnrounded,
    attempted,
    detail: {
      id: part.id,
      ...(part.label !== undefined ? { label: part.label } : {}),
      kind: 'numeric',
      earnedMarks,
      maxMarks,
      status: resolveStatus(attempted, earnedMarks, maxMarks),
      raw,
      correctValue: part.correctValue,
      ...(part.tolerance !== undefined ? { tolerance: part.tolerance } : {}),
    },
  };
}

type InteractiveProFormaRow = Exclude<
  ProFormaRow,
  { kind: 'section-header' } | { kind: 'note' }
>;

function isInteractiveProFormaRow(row: ProFormaRow): row is InteractiveProFormaRow {
  return row.kind !== 'section-header' && row.kind !== 'note';
}

function scoreProFormaRow(
  row: InteractiveProFormaRow,
  rowAnswer: ProFormaRowAnswer | undefined,
  rowWeight: number,
): {
  earnedUnrounded: number;
  attempted: boolean;
  detail: ProFormaRowScoreDetail;
} {
  const maxMarks = round4(rowWeight);

  if (row.kind === 'dropdown') {
    const rawIdx =
      rowAnswer?.kind === 'dropdown' ? rowAnswer.selectedIndex : undefined;
    const selectedIndex =
      typeof rawIdx === 'number' && Number.isInteger(rawIdx) ? rawIdx : null;
    const attempted = selectedIndex !== null;
    const dropdownCorrect = attempted && selectedIndex === row.correctIndex;
    const earnedUnrounded = dropdownCorrect ? rowWeight : 0;
    const earnedMarks = round4(earnedUnrounded);

    return {
      earnedUnrounded,
      attempted,
      detail: {
        id: row.id,
        label: row.label,
        kind: 'dropdown',
        earnedMarks,
        maxMarks,
        status: resolveStatus(attempted, earnedMarks, maxMarks),
        selectedIndex,
        correctIndex: row.correctIndex,
        dropdownCorrect,
      },
    };
  }

  if (row.kind === 'dropdown-numeric') {
    // dropdown-numeric: split 50/50 between dropdown and numeric
    const halfWeight = rowWeight * 0.5;
    const rawIdx =
      rowAnswer?.kind === 'dropdown-numeric' ? rowAnswer.selectedIndex : undefined;
    const selectedIndex =
      typeof rawIdx === 'number' && Number.isInteger(rawIdx) ? rawIdx : null;
    const dropdownAttempted = selectedIndex !== null;
    const dropdownCorrect = dropdownAttempted && selectedIndex === row.correctIndex;

    const raw = rowAnswer?.kind === 'dropdown-numeric' ? rowAnswer.raw : '';
    const parsed = parseStrictNumeric(raw);
    const numericAttempted = parsed.state !== 'empty';
    const numericCorrect = isNumericWithinTolerance(
      raw,
      row.correctValue,
      row.tolerance ?? 0,
    );

    const attempted = dropdownAttempted || numericAttempted;
    const earnedUnrounded =
      (dropdownCorrect ? halfWeight : 0) + (numericCorrect ? halfWeight : 0);
    const earnedMarks = round4(earnedUnrounded);

    return {
      earnedUnrounded,
      attempted,
      detail: {
        id: row.id,
        label: row.label,
        kind: 'dropdown-numeric',
        earnedMarks,
        maxMarks,
        status: resolveStatus(attempted, earnedMarks, maxMarks),
        raw,
        correctValue: row.correctValue,
        ...(row.tolerance !== undefined ? { tolerance: row.tolerance } : {}),
        numericCorrect,
        selectedIndex,
        correctIndex: row.correctIndex,
        dropdownCorrect,
      },
    };
  }

  // numeric / subtotal / total
  const raw =
    rowAnswer &&
    (rowAnswer.kind === 'numeric' ||
      rowAnswer.kind === 'subtotal' ||
      rowAnswer.kind === 'total')
      ? rowAnswer.raw
      : '';
  const parsed = parseStrictNumeric(raw);
  const attempted = parsed.state !== 'empty';
  const numericCorrect = isNumericWithinTolerance(
    raw,
    row.correctValue,
    row.tolerance ?? 0,
  );
  const earnedUnrounded = numericCorrect ? rowWeight : 0;
  const earnedMarks = round4(earnedUnrounded);

  return {
    earnedUnrounded,
    attempted,
    detail: {
      id: row.id,
      label: row.label,
      kind: row.kind,
      earnedMarks,
      maxMarks,
      status: resolveStatus(attempted, earnedMarks, maxMarks),
      raw,
      correctValue: row.correctValue,
      ...(row.tolerance !== undefined ? { tolerance: row.tolerance } : {}),
      numericCorrect,
    },
  };
}

function scoreQuestion(
  question: Question,
  answer: AnswerValue | undefined,
): QuestionScoreDetail {
  const maxMarks = round4(question.marks);

  if (question.kind === 'single-choice') {
    const rawIdx =
      answer?.kind === 'single-choice' ? answer.selectedIndex : undefined;
    const selectedIndex =
      typeof rawIdx === 'number' && Number.isInteger(rawIdx) ? rawIdx : null;
    const attempted = selectedIndex !== null;
    const isCorrect = attempted && selectedIndex === question.correctIndex;
    const earnedMarks = isCorrect ? maxMarks : 0;

    return {
      questionId: question.id,
      kind: 'single-choice',
      earnedMarks,
      maxMarks,
      status: resolveStatus(attempted, earnedMarks, maxMarks),
      attempted,
      selectedIndex,
      correctIndex: question.correctIndex,
    };
  }

  if (question.kind === 'multiple-response') {
    const rawSelected =
      answer?.kind === 'multiple-response' ? answer.selectedIndices : [];
    const uniqueSelected: number[] = [];
    const seen = new Set<number>();
    for (const idx of rawSelected) {
      if (
        Number.isInteger(idx) &&
        idx >= 0 &&
        idx < question.options.length &&
        !seen.has(idx)
      ) {
        seen.add(idx);
        uniqueSelected.push(idx);
      }
    }

    const attempted = uniqueSelected.length > 0;
    const capped = uniqueSelected.slice(0, question.correctIndices.length);
    const correctSet = new Set(question.correctIndices);
    const rightPicked = capped.filter((idx) => correctSet.has(idx)).length;
    const earnedMarks =
      question.correctIndices.length > 0
        ? round4((rightPicked / question.correctIndices.length) * question.marks)
        : 0;

    return {
      questionId: question.id,
      kind: 'multiple-response',
      earnedMarks,
      maxMarks,
      status: resolveStatus(attempted, earnedMarks, maxMarks),
      attempted,
      selectedIndices: capped,
      correctIndices: [...question.correctIndices],
    };
  }

  if (question.kind === 'select-blank') {
    const blanksMap = answer?.kind === 'select-blank' ? answer.blanks : undefined;
    const { earnedUnrounded, attempted, details } = scoreSelectBlanks(
      question.blanks,
      blanksMap,
      question.marks,
    );
    const earnedMarks = round4(earnedUnrounded);

    return {
      questionId: question.id,
      kind: 'select-blank',
      earnedMarks,
      maxMarks,
      status: resolveStatus(attempted, earnedMarks, maxMarks),
      attempted,
      blanks: details,
    };
  }

  if (question.kind === 'numeric') {
    const raw = answer?.kind === 'numeric' ? answer.raw : '';
    const parsed = parseStrictNumeric(raw);
    const attempted = parsed.state !== 'empty';
    const isCorrect = isNumericWithinTolerance(
      raw,
      question.correctValue,
      question.tolerance ?? 0,
    );
    const earnedMarks = isCorrect ? maxMarks : 0;

    return {
      questionId: question.id,
      kind: 'numeric',
      earnedMarks,
      maxMarks,
      status: resolveStatus(attempted, earnedMarks, maxMarks),
      attempted,
      raw,
      correctValue: question.correctValue,
      ...(question.tolerance !== undefined ? { tolerance: question.tolerance } : {}),
    };
  }

  if (question.kind === 'multi-part') {
    const partsMap = answer?.kind === 'multi-part' ? answer.parts : undefined;
    const weights = distributeWeights(
      question.parts.map((p) => ({ marks: p.marks })),
      question.marks,
      false,
    );

    let totalEarnedUnrounded = 0;
    let attempted = false;
    const partDetails: SubPartScoreDetail[] = question.parts.map((part, idx) => {
      const partAnswer =
        partsMap && Object.hasOwn(partsMap, part.id) ? partsMap[part.id] : undefined;
      const scored = scoreSubPart(part, partAnswer, weights[idx] ?? 0);
      totalEarnedUnrounded += scored.earnedUnrounded;
      if (scored.attempted) attempted = true;
      return scored.detail;
    });

    const earnedMarks = round4(totalEarnedUnrounded);
    return {
      questionId: question.id,
      kind: 'multi-part',
      earnedMarks,
      maxMarks,
      status: resolveStatus(attempted, earnedMarks, maxMarks),
      attempted,
      parts: partDetails,
    };
  }

  // scenario
  const rowsMap = answer?.kind === 'scenario' ? answer.rows : undefined;
  const interactiveRows = question.proForma.rows.filter(isInteractiveProFormaRow);
  const weights = distributeWeights(
    interactiveRows.map((row) => ({
      marks: row.marks,
      cells: row.kind === 'dropdown-numeric' ? 2 : 1,
    })),
    question.marks,
    true,
  );

  let totalEarnedUnrounded = 0;
  let attempted = false;
  const rowDetails: ProFormaRowScoreDetail[] = interactiveRows.map((row, idx) => {
    const rowAnswer =
      rowsMap && Object.hasOwn(rowsMap, row.id) ? rowsMap[row.id] : undefined;
    const scored = scoreProFormaRow(row, rowAnswer, weights[idx] ?? 0);
    totalEarnedUnrounded += scored.earnedUnrounded;
    if (scored.attempted) attempted = true;
    return scored.detail;
  });

  const earnedMarks = round4(totalEarnedUnrounded);
  return {
    questionId: question.id,
    kind: 'scenario',
    earnedMarks,
    maxMarks,
    status: resolveStatus(attempted, earnedMarks, maxMarks),
    attempted,
    rows: rowDetails,
  };
}

function summarizeGroup(
  name: string,
  questions: readonly Question[],
  questionScores: Record<number, QuestionScoreDetail>,
): GroupBreakdown {
  let earnedSum = 0;
  let totalSum = 0;
  let attemptedMaxSum = 0;
  let correct = 0;
  let partial = 0;
  let wrong = 0;
  let unanswered = 0;

  for (const question of questions) {
    if (!Object.hasOwn(questionScores, question.id)) continue;
    const detail = questionScores[question.id];
    earnedSum += detail.earnedMarks;
    totalSum += detail.maxMarks;
    if (detail.attempted) {
      attemptedMaxSum += detail.maxMarks;
    }
    if (detail.status === 'correct') correct += 1;
    else if (detail.status === 'partial') partial += 1;
    else if (detail.status === 'wrong') wrong += 1;
    else unanswered += 1;
  }

  const earnedMarks = round4(earnedSum);
  const totalMarks = round4(totalSum);
  const percentage = totalMarks > 0 ? round2((earnedMarks / totalMarks) * 100) : 0;
  const attempted = correct + partial + wrong;
  const accuracy =
    attemptedMaxSum > 0 ? round2((earnedMarks / attemptedMaxSum) * 100) : null;

  return {
    name,
    earnedMarks,
    totalMarks,
    percentage,
    correct,
    partial,
    wrong,
    unanswered,
    attempted,
    totalQuestions: questions.length,
    accuracy,
  };
}

function buildGroupBreakdowns(
  questions: readonly Question[],
  questionScores: Record<number, QuestionScoreDetail>,
  getGroupName: (question: Question) => string,
): GroupBreakdown[] {
  const groups = new Map<string, Question[]>();
  for (const question of questions) {
    const key = getGroupName(question);
    const list = groups.get(key);
    if (list) {
      list.push(question);
    } else {
      groups.set(key, [question]);
    }
  }

  const result: GroupBreakdown[] = [];
  for (const [name, groupQuestions] of groups.entries()) {
    result.push(summarizeGroup(name, groupQuestions, questionScores));
  }
  return result;
}

export function scoreAttempt(
  exam: Exam,
  answers: Record<number, AnswerValue>,
  passPercentageOverride?: number,
): AttemptResult {
  const questionScores: Record<number, QuestionScoreDetail> = {};
  for (const question of exam.questions) {
    const answer = Object.hasOwn(answers, question.id)
      ? answers[question.id]
      : undefined;
    questionScores[question.id] = scoreQuestion(question, answer);
  }

  const overall = summarizeGroup('Overall', exam.questions, questionScores);
  const passPercentage = passPercentageOverride ?? exam.passPercentage ?? 50;
  const passed = overall.percentage >= passPercentage;

  const bySubject = buildGroupBreakdowns(
    exam.questions,
    questionScores,
    (q) => q.subject,
  );

  const hasSections = exam.questions.some(
    (q) => q.section !== undefined && q.section.trim().length > 0,
  );
  const bySection = hasSections
    ? buildGroupBreakdowns(
        exam.questions,
        questionScores,
        (q) => (q.section && q.section.trim().length > 0 ? q.section.trim() : 'Other'),
      )
    : [];

  return {
    earnedMarks: overall.earnedMarks,
    totalMarks: overall.totalMarks,
    percentage: overall.percentage,
    passPercentage,
    passed,
    correct: overall.correct,
    partial: overall.partial,
    wrong: overall.wrong,
    unanswered: overall.unanswered,
    attempted: overall.attempted,
    totalQuestions: overall.totalQuestions,
    accuracy: overall.accuracy,
    questionScores,
    bySubject,
    bySection,
  };
}

function cloneQuestion(question: Question): Question {
  const shared = {
    ...(question.tables ? { tables: question.tables.map(cloneTable) } : {}),
    ...(question.exhibitIds ? { exhibitIds: [...question.exhibitIds] } : {}),
  };

  if (question.kind === 'single-choice') {
    return { ...question, ...shared, options: [...question.options] };
  }
  if (question.kind === 'multiple-response') {
    return {
      ...question,
      ...shared,
      options: [...question.options],
      correctIndices: [...question.correctIndices],
    };
  }
  if (question.kind === 'select-blank') {
    return {
      ...question,
      ...shared,
      blanks: question.blanks.map((b) => ({ ...b, options: [...b.options] })),
    };
  }
  if (question.kind === 'multi-part') {
    return {
      ...question,
      ...shared,
      parts: question.parts.map((part) => {
        if (part.kind === 'single-choice') {
          return { ...part, options: [...part.options] };
        }
        if (part.kind === 'select-blank') {
          return {
            ...part,
            blanks: part.blanks.map((b) => ({ ...b, options: [...b.options] })),
          };
        }
        return { ...part };
      }),
    };
  }
  if (question.kind === 'numeric') {
    return { ...question, ...shared };
  }
  return {
    ...question,
    ...shared,
    ...(question.exhibits ? { exhibits: question.exhibits.map(cloneExhibit) } : {}),
    proForma: {
      ...question.proForma,
      rows: question.proForma.rows.map((row) =>
        'options' in row ? { ...row, options: [...row.options] } : { ...row },
      ),
    },
  };
}

/**
 * Builds a Retry Attempt Exam containing all Questions with status
 * 'wrong' | 'partial' | 'unanswered', preserving referenced Exhibits and
 * computing a proportionally suggested duration (minimum 1 minute).
 * Returns null if all Questions were answered correctly.
 */
export function buildRetryExam(
  exam: Exam,
  answers: Record<number, AnswerValue>,
  durationMinutes: number,
): Exam | null {
  const result = scoreAttempt(exam, answers);
  const retryQuestions = exam.questions.filter((question) => {
    const score = Object.hasOwn(result.questionScores, question.id)
      ? result.questionScores[question.id]
      : undefined;
    return !score || score.status !== 'correct';
  });

  if (retryQuestions.length === 0) {
    return null;
  }

  const retryMarks = retryQuestions.reduce((sum, q) => sum + q.marks, 0);
  const ratio =
    result.totalMarks > 0
      ? retryMarks / result.totalMarks
      : retryQuestions.length / exam.questions.length;
  const suggestedDuration = Math.max(1, Math.round(durationMinutes * ratio));

  const referencedExhibitIds = new Set<string>();
  for (const question of retryQuestions) {
    if (question.exhibitId) {
      referencedExhibitIds.add(question.exhibitId);
    }
    if (question.exhibitIds) {
      for (const id of question.exhibitIds) {
        referencedExhibitIds.add(id);
      }
    }
  }

  const keptExhibits = exam.exhibits?.filter((exhibit) =>
    referencedExhibitIds.has(exhibit.id),
  );

  const retryTitle = exam.examTitle.endsWith('(Retry)')
    ? exam.examTitle
    : `${exam.examTitle} (Retry)`;

  const retryExam: Exam = {
    examTitle: retryTitle,
    ...(exam.subject !== undefined ? { subject: exam.subject } : {}),
    durationMinutes: suggestedDuration,
    ...(exam.passPercentage !== undefined
      ? { passPercentage: exam.passPercentage }
      : {}),
    ...(exam.keyStatus !== undefined ? { keyStatus: exam.keyStatus } : {}),
    questions: retryQuestions.map(cloneQuestion),
  };

  if (keptExhibits && keptExhibits.length > 0) {
    retryExam.exhibits = keptExhibits.map(cloneExhibit);
  }

  return retryExam;
}
