export type ExamKeyStatus = 'official' | 'unofficial-ai';

export type FinancialTableRowKind = 'heading' | 'line' | 'subtotal' | 'total';

export interface FinancialTableRow {
  label: string;
  values?: string[];
  kind?: FinancialTableRowKind;
  indent?: 0 | 1 | 2;
}

export interface FinancialTable {
  id?: string;
  title?: string;
  subtitle?: string;
  columns: string[];
  numericColumns?: number[];
  rows: FinancialTableRow[];
}

export interface Exhibit {
  id: string;
  title?: string;
  text?: string;
  tables?: FinancialTable[];
  notes?: string[];
}

export interface SelectBlankDef {
  id: string;
  options: string[];
  correctIndex: number;
}

export interface SubPartBase {
  id: string;
  label?: string;
  marks?: number;
  explanation?: string;
}

export interface SingleChoiceSubPart extends SubPartBase {
  kind: 'single-choice';
  prompt?: string;
  options: string[];
  correctIndex: number;
}

export interface SelectBlankSubPart extends SubPartBase {
  kind: 'select-blank';
  template: string;
  blanks: SelectBlankDef[];
}

export interface NumericSubPart extends SubPartBase {
  kind: 'numeric';
  prompt?: string;
  correctValue: number;
  tolerance?: number;
  unitPrefix?: string;
  unitSuffix?: string;
}

export type SubPart = SingleChoiceSubPart | SelectBlankSubPart | NumericSubPart;

export interface ProFormaSectionHeaderRow {
  id: string;
  kind: 'section-header';
  label: string;
  indent?: 0 | 1 | 2;
}

export interface ProFormaNoteRow {
  id: string;
  kind: 'note';
  label: string;
  value?: string;
  indent?: 0 | 1 | 2;
}

export interface ProFormaNumericRow {
  id: string;
  kind: 'numeric' | 'subtotal' | 'total';
  label: string;
  indent?: 0 | 1 | 2;
  correctValue: number;
  tolerance?: number;
  marks?: number;
  unitPrefix?: string;
  unitSuffix?: string;
  explanation?: string;
}

export interface ProFormaDropdownRow {
  id: string;
  kind: 'dropdown';
  label: string;
  indent?: 0 | 1 | 2;
  options: string[];
  correctIndex: number;
  marks?: number;
  explanation?: string;
}

export interface ProFormaDropdownNumericRow {
  id: string;
  kind: 'dropdown-numeric';
  label: string;
  indent?: 0 | 1 | 2;
  options: string[];
  correctIndex: number;
  correctValue: number;
  tolerance?: number;
  marks?: number;
  unitPrefix?: string;
  unitSuffix?: string;
  explanation?: string;
}

export type ProFormaRow =
  | ProFormaSectionHeaderRow
  | ProFormaNoteRow
  | ProFormaNumericRow
  | ProFormaDropdownRow
  | ProFormaDropdownNumericRow;

export interface ProFormaStatement {
  title: string;
  subtitle?: string;
  valueColumnHeader?: string;
  rows: ProFormaRow[];
}

export interface QuestionBase {
  id: number;
  subject: string;
  section?: string;
  marks: number;
  question: string;
  tables?: FinancialTable[];
  exhibitId?: string;
  exhibitIds?: string[];
  explanation?: string;
}

export interface SingleChoiceQuestion extends QuestionBase {
  kind: 'single-choice';
  options: string[];
  correctIndex: number;
}

export interface MultipleResponseQuestion extends QuestionBase {
  kind: 'multiple-response';
  options: string[];
  correctIndices: number[];
}

export interface MultiPartQuestion extends QuestionBase {
  kind: 'multi-part';
  parts: SubPart[];
}

export interface SelectBlankQuestion extends QuestionBase {
  kind: 'select-blank';
  template: string;
  blanks: SelectBlankDef[];
}

export interface NumericQuestion extends QuestionBase {
  kind: 'numeric';
  correctValue: number;
  tolerance?: number;
  unitPrefix?: string;
  unitSuffix?: string;
  label?: string;
}

export interface ScenarioQuestion extends QuestionBase {
  kind: 'scenario';
  exhibits?: Exhibit[];
  proForma: ProFormaStatement;
}

export type Question =
  | SingleChoiceQuestion
  | MultipleResponseQuestion
  | MultiPartQuestion
  | SelectBlankQuestion
  | NumericQuestion
  | ScenarioQuestion;

export interface Exam {
  examTitle: string;
  subject?: string;
  durationMinutes: number;
  passPercentage?: number;
  keyStatus?: ExamKeyStatus;
  exhibits?: Exhibit[];
  questions: Question[];
}

/**
 * Answer-isolated projections used during an active Attempt
 * so answer keys and explanations are never exposed before submission.
 */
export type AttemptSelectBlankDef = Omit<SelectBlankDef, 'correctIndex'>;

export type AttemptSubPart =
  | Omit<SingleChoiceSubPart, 'correctIndex' | 'explanation'>
  | (Omit<SelectBlankSubPart, 'blanks' | 'explanation'> & {
      blanks: AttemptSelectBlankDef[];
    })
  | Omit<NumericSubPart, 'correctValue' | 'tolerance' | 'explanation'>;

export type AttemptProFormaRow =
  | ProFormaSectionHeaderRow
  | ProFormaNoteRow
  | Omit<ProFormaNumericRow, 'correctValue' | 'tolerance' | 'explanation'>
  | Omit<ProFormaDropdownRow, 'correctIndex' | 'explanation'>
  | Omit<
      ProFormaDropdownNumericRow,
      'correctIndex' | 'correctValue' | 'tolerance' | 'explanation'
    >;

export type AttemptProFormaStatement = Omit<ProFormaStatement, 'rows'> & {
  rows: AttemptProFormaRow[];
};

export type AttemptQuestion =
  | Omit<SingleChoiceQuestion, 'correctIndex' | 'explanation'>
  | (Omit<MultipleResponseQuestion, 'correctIndices' | 'explanation'> & {
      requiredSelections: number;
    })
  | (Omit<MultiPartQuestion, 'parts' | 'explanation'> & {
      parts: AttemptSubPart[];
    })
  | (Omit<SelectBlankQuestion, 'blanks' | 'explanation'> & {
      blanks: AttemptSelectBlankDef[];
    })
  | Omit<NumericQuestion, 'correctValue' | 'tolerance' | 'explanation'>
  | (Omit<ScenarioQuestion, 'proForma' | 'explanation'> & {
      proForma: AttemptProFormaStatement;
    });

export type AttemptExam = Omit<Exam, 'questions'> & {
  questions: AttemptQuestion[];
};

export type SubPartAnswer =
  | { kind: 'single-choice'; selectedIndex?: number | null }
  | { kind: 'select-blank'; blanks: Record<string, number | null> }
  | { kind: 'numeric'; raw: string };

export type ProFormaRowAnswer =
  | { kind: 'numeric' | 'subtotal' | 'total'; raw: string }
  | { kind: 'dropdown'; selectedIndex?: number | null }
  | { kind: 'dropdown-numeric'; selectedIndex?: number | null; raw: string };

export type AnswerValue =
  | { kind: 'single-choice'; selectedIndex?: number | null }
  | { kind: 'multiple-response'; selectedIndices: number[] }
  | { kind: 'multi-part'; parts: Record<string, SubPartAnswer> }
  | { kind: 'select-blank'; blanks: Record<string, number | null> }
  | { kind: 'numeric'; raw: string }
  | { kind: 'scenario'; rows: Record<string, ProFormaRowAnswer> };

export interface ExamOverrides {
  durationMinutes: number;
  passPercentage?: number;
}

export type AutoSubmittedReason = 'deadline-expired' | 'expired-on-reload';

export interface ActiveAttempt {
  attemptId: string;
  serverAttemptToken?: string;
  exam: AttemptExam;
  examSlug?: string;
  examId?: string;
  examKind?: 'official' | 'custom';
  examSource?: 'bundled' | 'cloud' | 'local';
  courseSlug?: string | null;
  isOfficialExam?: boolean;
  studentName?: string;
  overrides: ExamOverrides;
  startedAt: number;
  /** Wall-clock Deadline (ms since epoch) per ADR-0002. */
  endsAt: number;
  answers: Record<number, AnswerValue>;
  flaggedIds: number[];
  currentQuestionIndex?: number;
  isRetryAttempt?: boolean;
  retryFromHistoryId?: string;
}

export type ScoreStatus = 'correct' | 'partial' | 'wrong' | 'unanswered';

export interface BlankScoreDetail {
  id: string;
  earnedMarks: number;
  maxMarks: number;
  status: ScoreStatus;
  selectedIndex: number | null;
  correctIndex: number;
}

export interface SubPartScoreDetail {
  id: string;
  label?: string;
  kind: SubPart['kind'];
  earnedMarks: number;
  maxMarks: number;
  status: ScoreStatus;
  selectedIndex?: number | null;
  correctIndex?: number;
  raw?: string;
  correctValue?: number;
  tolerance?: number;
  blanks?: BlankScoreDetail[];
}

export interface ProFormaRowScoreDetail {
  id: string;
  label: string;
  kind: Exclude<ProFormaRow['kind'], 'section-header' | 'note'>;
  earnedMarks: number;
  maxMarks: number;
  status: ScoreStatus;
  raw?: string;
  correctValue?: number;
  tolerance?: number;
  numericCorrect?: boolean;
  selectedIndex?: number | null;
  correctIndex?: number;
  dropdownCorrect?: boolean;
}

export interface QuestionScoreDetail {
  questionId: number;
  kind: Question['kind'];
  earnedMarks: number;
  maxMarks: number;
  status: ScoreStatus;
  attempted: boolean;
  selectedIndex?: number | null;
  correctIndex?: number;
  selectedIndices?: number[];
  correctIndices?: number[];
  raw?: string;
  correctValue?: number;
  tolerance?: number;
  blanks?: BlankScoreDetail[];
  parts?: SubPartScoreDetail[];
  rows?: ProFormaRowScoreDetail[];
}

export interface GroupBreakdown {
  name: string;
  earnedMarks: number;
  totalMarks: number;
  percentage: number;
  correct: number;
  partial: number;
  wrong: number;
  unanswered: number;
  attempted: number;
  totalQuestions: number;
  accuracy: number | null;
}

export interface AttemptResult {
  earnedMarks: number;
  totalMarks: number;
  percentage: number;
  passPercentage: number;
  passed: boolean;
  correct: number;
  partial: number;
  wrong: number;
  unanswered: number;
  attempted: number;
  totalQuestions: number;
  accuracy: number | null;
  questionScores: Record<number, QuestionScoreDetail>;
  bySubject: GroupBreakdown[];
  bySection: GroupBreakdown[];
}

export interface HistoryEntry {
  id: string;
  exam: Exam;
  examSlug?: string;
  examId?: string;
  examKind?: 'official' | 'custom';
  courseSlug?: string | null;
  isOfficialExam?: boolean;
  studentName?: string;
  answers: Record<number, AnswerValue>;
  flaggedIds: number[];
  overrides: ExamOverrides;
  startedAt: number;
  submittedAt: number;
  timeTakenSeconds: number;
  autoSubmittedReason: AutoSubmittedReason | null;
  result: AttemptResult;
  isRetryAttempt?: boolean;
}

export interface LeaderboardExamDefinition {
  examId: string;
  courseSlug: string | null;
  title: string;
  subject: string;
  totalMarks: number;
  examKind: 'official' | 'custom';
  isOfficial: boolean;
  addedBy?: string;
}

export interface LeaderboardEntry {
  courseSlug: string;
  examId?: string;
  studentName: string;
  studentKey: string;
  earnedMarks: number;
  totalMarks: number;
  percentage: number;
  averagePercentage?: number;
  examsCompleted?: number;
  totalOfficialExams?: number;
  timeTakenSeconds: number;
  submittedAt: number;
}

export type LeaderboardData = Record<string, LeaderboardEntry[]>;
export type ExamLeaderboardData = Record<string, LeaderboardEntry[]>;

export interface LeaderboardSubmitOutcome {
  status:
    | 'updated'
    | 'kept-better'
    | 'below-threshold'
    | 'ineligible'
    | 'local-only'
    | 'error';
  mode: 'online' | 'local';
  message: string;
  rank?: number;
  totalRanked?: number;
  examId?: string;
  courseSlug?: string | null;
  isOfficial?: boolean;
  examRank?: number;
  examTotalRanked?: number;
  earnedMarks?: number;
  totalMarks?: number;
  percentage?: number;
  reviewExam?: Exam;
}

export interface CustomExamSummary {
  examTitle: string;
  subject: string;
  subjects: Record<string, number>;
  questionCount: number;
  totalMarks: number;
  durationMinutes: number;
  passPercentage?: number;
  keyStatus?: ExamKeyStatus;
}

export interface SavedCustomExam {
  id: string;
  exam?: Exam;
  summary?: CustomExamSummary;
  addedAt: number;
  addedBy?: string;
  source?: 'cloud' | 'local';
  courseSlug?: string | null;
  isOfficial?: boolean;
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export type ParseExamResult =
  | { ok: true; exam: Exam }
  | { ok: false; issues: ValidationIssue[] };

export type ParseAttemptExamResult =
  | { ok: true; exam: AttemptExam }
  | { ok: false; issues: ValidationIssue[] };

export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'newline' }
  | { type: 'bold'; children: InlineToken[] }
  | { type: 'italic'; children: InlineToken[] }
  | { type: 'underline'; children: InlineToken[] };
