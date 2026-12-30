import {
  Fragment,
  Suspense,
  lazy,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpenText,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Clock,
  Flag,
  FolderOpen,
  Lightbulb,
  MinusCircle,
  RefreshCw,
  RotateCcw,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { AppFooter } from '../components/AppFooter';
import { FinancialTable } from '../components/FinancialTable';
import { RichText } from '../components/RichText';
import { resolveQuestionExhibits } from '../domain/exhibits';
import { parseStrictNumeric } from '../domain/numeric';
import { getOptionLabel } from '../domain/optionLabels';
import { formatHMMSS, formatMMSS } from '../domain/timer';
import type {
  BlankScoreDetail,
  Exhibit,
  GroupBreakdown,
  HistoryEntry,
  LeaderboardSubmitOutcome,
  MultiPartQuestion,
  NumericQuestion,
  ProFormaRowScoreDetail,
  QuestionScoreDetail,
  ScenarioQuestion,
  ScoreStatus,
  SelectBlankDef,
  SelectBlankQuestion,
  SubPart,
  SubPartScoreDetail,
} from '../domain/types';
import {
  formatAccuracy,
  formatPercentage,
  formatScore,
  formatTimestamp,
} from '../utils/format';
import { getSubjectBadgeClass } from '../utils/subjects';

const LazySelectionLookupPopover = lazy(() =>
  import('../components/SelectionLookupPopover').then((m) => ({
    default: m.SelectionLookupPopover,
  })),
);

export interface ResultViewProps {
  entry: HistoryEntry;
  historySaveWarning?: string | null;
  leaderboardOutcome?: LeaderboardSubmitOutcome | null;
  onRetakeExam: (entry: HistoryEntry) => void;
  onPracticeWrongUnanswered: (entry: HistoryEntry) => void;
  onLoadNewExam: () => void;
  onViewLeaderboard?: () => void;
  onOpenGuide?: () => void;
}

type ReviewFilter = 'all' | 'wrong' | 'partial' | 'unanswered' | 'flagged' | 'correct';

const HOVER_LOOKUP_STORAGE_KEY = 'ca_exam_hover_lookup';

function loadHoverLookupPreference(): boolean {
  try {
    const raw = window.localStorage.getItem(HOVER_LOOKUP_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // Ignore storage access errors
  }
  return true;
}

const STATUS_BADGE: Record<ScoreStatus, { label: string; className: string }> = {
  correct: {
    label: 'Correct',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  partial: {
    label: 'Partial',
    className: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  wrong: {
    label: 'Wrong',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  unanswered: {
    label: 'Unanswered',
    className: 'border-slate-200 bg-slate-100 text-slate-700',
  },
};

const INDENT_CLASS: Record<0 | 1 | 2, string> = {
  0: 'pl-3.5',
  1: 'pl-7',
  2: 'pl-11',
};

function formatNumericWithUnits(
  value: number,
  unitPrefix?: string,
  unitSuffix?: string,
  tolerance?: number,
): string {
  const base = `${unitPrefix ? `${unitPrefix} ` : ''}${value}${unitSuffix ? ` ${unitSuffix}` : ''}`;
  if (tolerance !== undefined && tolerance > 0) {
    return `${base} (±${tolerance})`;
  }
  return base;
}

function formatElapsedDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  return safe >= 3600 ? formatHMMSS(safe) : formatMMSS(safe);
}

function supportsFineHoverPointer(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return true;
    }
    if (
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(hover: none)').matches
    ) {
      return false;
    }
  }
  return typeof navigator === 'undefined' || (navigator.maxTouchPoints ?? 0) === 0;
}

interface BreakdownTableProps {
  title: string;
  groupColumnLabel: string;
  rows: GroupBreakdown[];
}

function BreakdownTable({ title, groupColumnLabel, rows }: BreakdownTableProps) {
  const headingId = useId();

  return (
    <section className="overflow-hidden rounded-xl border border-[#dee2e6] bg-white shadow-2xs">
      <div className="icab-blue-ribbon px-5 py-2.5 text-white">
        <h2 id={headingId} className="text-base font-semibold text-white">
          {title}
        </h2>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby={headingId}
        className="subject-table-wrapper overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-[#0f6cbf]"
      >
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th
                scope="col"
                className="sticky left-0 z-10 bg-slate-50 px-4 py-3 shadow-[1px_0_0_0_#e2e8f0] sm:px-5"
              >
                {groupColumnLabel}
              </th>
              <th scope="col" className="px-3 py-3 text-right">
                Earned / Max
              </th>
              <th scope="col" className="px-3 py-3 text-right">
                %
              </th>
              <th scope="col" className="px-3 py-3 text-right">
                Correct
              </th>
              <th scope="col" className="px-3 py-3 text-right">
                Partial
              </th>
              <th scope="col" className="px-3 py-3 text-right">
                Wrong
              </th>
              <th scope="col" className="px-3 py-3 text-right">
                Unanswered
              </th>
              <th scope="col" className="px-5 py-3 text-right">
                Accuracy
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 tabular-nums">
            {rows.map((row) => (
              <tr key={row.name} className="group hover:bg-slate-50/70">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-white px-4 py-3 font-semibold text-slate-900 shadow-[1px_0_0_0_#e2e8f0] group-hover:bg-slate-50 sm:px-5"
                >
                  {row.name}
                </th>
                <td className="px-3 py-3 text-right font-semibold text-slate-900">
                  {formatScore(row.earnedMarks)} / {formatScore(row.totalMarks)}
                </td>
                <td className="px-3 py-3 text-right text-slate-700">
                  {formatPercentage(row.percentage)}
                </td>
                <td className="px-3 py-3 text-right font-medium text-emerald-700">
                  {row.correct}
                </td>
                <td className="px-3 py-3 text-right font-medium text-sky-700">
                  {row.partial}
                </td>
                <td className="px-3 py-3 text-right font-medium text-rose-700">
                  {row.wrong}
                </td>
                <td className="px-3 py-3 text-right text-slate-600">
                  {row.unanswered}
                </td>
                <td className="px-5 py-3 text-right font-medium text-slate-800">
                  {formatAccuracy(row.accuracy)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface ExhibitBlockListProps {
  exhibits: Exhibit[];
}

function ExhibitBlockList({ exhibits }: ExhibitBlockListProps) {
  return (
    <div className="space-y-3">
      {exhibits.map((exhibit, idx) => (
        <div
          key={exhibit.id}
          className="space-y-2.5 rounded-lg border border-slate-200 border-l-4 border-l-[#0f6cbf] bg-slate-50/70 p-3.5"
        >
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[#0a4a82]">
            {exhibit.title ? <RichText text={exhibit.title} /> : `Exhibit ${idx + 1}`}
          </h4>
          {exhibit.text && (
            <div className="text-sm leading-relaxed text-slate-800">
              <RichText text={exhibit.text} />
            </div>
          )}
          {exhibit.tables?.map((table, tblIdx) => (
            <FinancialTable key={table.id ?? tblIdx} table={table} />
          ))}
          {exhibit.notes && exhibit.notes.length > 0 && (
            <ul className="space-y-1 border-t border-slate-200/70 pt-2 text-xs leading-relaxed text-slate-700">
              {exhibit.notes.map((note, noteIdx) => (
                <li key={noteIdx}>
                  <RichText text={note} />
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

interface SelectBlankReviewProps {
  template: string;
  blanks: SelectBlankDef[];
  details?: BlankScoreDetail[];
}

function SelectBlankReview({ template, blanks, details }: SelectBlankReviewProps) {
  const blankById = new Map(blanks.map((b) => [b.id, b]));
  const detailById = new Map((details ?? []).map((d) => [d.id, d]));
  const segments = template.split(/(\{\{[^}]+\}\})/g);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm leading-8 text-slate-900 sm:text-[15px]">
      {segments.map((segment, idx) => {
        const match = /^\{\{([^}]+)\}\}$/.exec(segment);
        if (!match) {
          return segment ? <RichText key={idx} text={segment} /> : null;
        }
        const blankId = match[1].trim();
        const blank = blankById.get(blankId);
        const detail = detailById.get(blankId);
        if (!blank) {
          return <Fragment key={idx}>{segment}</Fragment>;
        }

        const selectedIdx = detail?.selectedIndex ?? null;
        const correctIdx = blank.correctIndex;
        const isCorrect = selectedIdx !== null && selectedIdx === correctIdx;
        const selectedLabel = selectedIdx !== null ? blank.options[selectedIdx] : null;
        const correctLabel = blank.options[correctIdx];

        if (isCorrect) {
          return (
            <span
              key={`${blankId}-${idx}`}
              className="mx-1 inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900"
            >
              <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
              <span>{selectedLabel}</span>
            </span>
          );
        }

        return (
          <span
            key={`${blankId}-${idx}`}
            className={`mx-1 inline-flex flex-wrap items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${
              selectedLabel !== null
                ? 'border-rose-300 bg-rose-50 text-rose-900'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            <span className={selectedLabel !== null ? 'line-through' : 'italic text-slate-500'}>
              {selectedLabel ?? 'Unanswered'}
            </span>
            <span aria-hidden="true" className="text-slate-400">
              →
            </span>
            <span className="text-emerald-800">{correctLabel}</span>
          </span>
        );
      })}
    </div>
  );
}

interface NumericComparisonProps {
  raw: string;
  correctValue: number;
  tolerance?: number;
  unitPrefix?: string;
  unitSuffix?: string;
  isCorrect: boolean;
}

function NumericComparison({
  raw,
  correctValue,
  tolerance,
  unitPrefix,
  unitSuffix,
  isCorrect,
}: NumericComparisonProps) {
  const parsed = parseStrictNumeric(raw);
  const hasInput = parsed.state !== 'empty';
  const expectedDisplay = formatNumericWithUnits(
    correctValue,
    unitPrefix,
    unitSuffix,
    tolerance,
  );
  const yourDisplay = hasInput
    ? `${unitPrefix ? `${unitPrefix} ` : ''}${raw.trim()}${unitSuffix ? ` ${unitSuffix}` : ''}`
    : 'Unanswered';

  return (
    <div className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-2">
        <div
          className={`rounded-lg border px-3.5 py-2.5 ${
            !hasInput
              ? 'border-slate-200 bg-slate-50 text-slate-700'
              : isCorrect
                ? 'border-emerald-300 bg-emerald-50/80 text-emerald-950'
                : 'border-rose-300 bg-rose-50/80 text-rose-950'
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Your Answer
          </div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
            {yourDisplay}
          </div>
        </div>

        <div className="rounded-lg border border-emerald-300 bg-emerald-50/60 px-3.5 py-2.5 text-emerald-950">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
            Expected Answer
          </div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
            {expectedDisplay}
          </div>
        </div>
      </div>

      {parsed.state === 'invalid' && (
        <p className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          <span>Invalid numeric format: {parsed.hint}</span>
        </p>
      )}
    </div>
  );
}

interface ScenarioReviewBodyProps {
  question: ScenarioQuestion;
  detail: QuestionScoreDetail;
  exhibits: Exhibit[];
}

function ScenarioReviewBody({ question, detail, exhibits }: ScenarioReviewBodyProps) {
  const [exhibitsExpanded, setExhibitsExpanded] = useState(false);

  const rowDetailById = useMemo(() => {
    const map = new Map<string, ProFormaRowScoreDetail>();
    for (const rowDetail of detail.rows ?? []) {
      map.set(rowDetail.id, rowDetail);
    }
    return map;
  }, [detail.rows]);

  const hasExhibitContent =
    exhibits.length > 0 || (question.tables !== undefined && question.tables.length > 0);

  return (
    <div className="mt-4 space-y-4">
      {/* Collapsible / Expandable Exhibits */}
      {hasExhibitContent && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/60">
          <button
            type="button"
            aria-expanded={exhibitsExpanded}
            onClick={() => setExhibitsExpanded((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-semibold text-[#0a4a82] hover:bg-slate-100/70 focus-visible:outline-2 focus-visible:outline-[#0f6cbf]"
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpenText className="h-4 w-4 text-[#0f6cbf]" aria-hidden="true" />
              <span>
                {exhibitsExpanded ? 'Hide Exhibits' : 'Show Exhibits'} ({exhibits.length})
              </span>
            </span>
            {exhibitsExpanded ? (
              <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
            )}
          </button>

          {exhibitsExpanded && (
            <div className="space-y-3 border-t border-slate-200 p-3.5">
              {exhibits.length > 0 && <ExhibitBlockList exhibits={exhibits} />}
              {question.tables?.map((table, tblIdx) => (
                <FinancialTable key={table.id ?? `sc-tbl-${tblIdx}`} table={table} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Pro-forma Statement Row-by-Row Review Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3">
          <h3 className="text-sm font-bold text-slate-900">
            <RichText text={question.proForma.title} />
          </h3>
          {question.proForma.subtitle && (
            <p className="mt-0.5 text-xs text-slate-600">
              <RichText text={question.proForma.subtitle} />
            </p>
          )}
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label={question.proForma.title}
          className="subject-table-wrapper overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-[#0f6cbf]"
        >
          <table className="w-full min-w-[720px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700">
                <th
                  scope="col"
                  className="sticky left-0 z-10 min-w-[150px] bg-slate-50 py-2.5 pl-3.5 pr-3 shadow-[1px_0_0_0_#cbd5e1]"
                >
                  Row Label
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Your Answer
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Model Answer
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Marks
                </th>
                <th scope="col" className="py-2.5 pl-3 pr-3.5">
                  Explanation
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {question.proForma.rows.map((row) => {
                const indentClass = INDENT_CLASS[row.indent ?? 0];

                if (row.kind === 'section-header') {
                  return (
                    <tr key={row.id} className="bg-slate-100/80">
                      <td
                        colSpan={5}
                        className={`py-2 pr-3.5 text-xs font-bold uppercase tracking-wide text-slate-800 ${indentClass}`}
                      >
                        <RichText text={row.label} />
                      </td>
                    </tr>
                  );
                }

                if (row.kind === 'note') {
                  return (
                    <tr key={row.id} className="bg-slate-50/40 text-slate-600 italic">
                      <td
                        className={`sticky left-0 z-10 bg-slate-50 py-2 pr-3 shadow-[1px_0_0_0_#e2e8f0] ${indentClass}`}
                      >
                        <RichText text={row.label} />
                      </td>
                      <td colSpan={4} className="px-3 py-2">
                        {row.value ? <RichText text={row.value} /> : null}
                      </td>
                    </tr>
                  );
                }

                const rowDetail = rowDetailById.get(row.id);
                const status = rowDetail?.status ?? 'unanswered';
                const isEmphasized = row.kind === 'subtotal' || row.kind === 'total';

                let yourCell: React.ReactNode = 'Unanswered';
                let modelCell: React.ReactNode = '—';

                if (row.kind === 'dropdown') {
                  const selIdx = rowDetail?.selectedIndex ?? null;
                  const selText = selIdx !== null ? row.options[selIdx] : null;
                  yourCell = selText ? (
                    <span
                      className={
                        rowDetail?.dropdownCorrect
                          ? 'font-medium text-emerald-800'
                          : 'font-medium text-rose-800'
                      }
                    >
                      {selText}
                    </span>
                  ) : (
                    <span className="italic text-slate-400">Unanswered</span>
                  );
                  modelCell = (
                    <span className="font-medium text-emerald-800">
                      {row.options[row.correctIndex]}
                    </span>
                  );
                } else if (row.kind === 'dropdown-numeric') {
                  const selIdx = rowDetail?.selectedIndex ?? null;
                  const selText = selIdx !== null ? row.options[selIdx] : null;
                  const raw = rowDetail?.raw ?? '';
                  const parsed = parseStrictNumeric(raw);
                  const hasRaw = parsed.state !== 'empty';
                  const numericDisplay = hasRaw
                    ? `${row.unitPrefix ? `${row.unitPrefix} ` : ''}${raw.trim()}${row.unitSuffix ? ` ${row.unitSuffix}` : ''}`
                    : null;

                  yourCell = (
                    <div className="space-y-0.5">
                      <div>
                        {selText ? (
                          <span
                            className={
                              rowDetail?.dropdownCorrect
                                ? 'font-medium text-emerald-800'
                                : 'font-medium text-rose-800'
                            }
                          >
                            {selText}
                          </span>
                        ) : (
                          <span className="italic text-slate-400">No option</span>
                        )}
                      </div>
                      <div className="font-mono tabular-nums">
                        {numericDisplay ? (
                          <span
                            className={
                              rowDetail?.numericCorrect
                                ? 'font-medium text-emerald-800'
                                : 'font-medium text-rose-800'
                            }
                          >
                            {numericDisplay}
                          </span>
                        ) : (
                          <span className="font-sans italic text-slate-400">No amount</span>
                        )}
                      </div>
                      {parsed.state === 'invalid' && (
                        <div className="text-[11px] font-medium text-amber-800">
                          {parsed.hint}
                        </div>
                      )}
                    </div>
                  );

                  modelCell = (
                    <div className="space-y-0.5 font-medium text-emerald-800">
                      <div>{row.options[row.correctIndex]}</div>
                      <div className="font-mono tabular-nums">
                        {formatNumericWithUnits(
                          row.correctValue,
                          row.unitPrefix,
                          row.unitSuffix,
                          row.tolerance,
                        )}
                      </div>
                    </div>
                  );
                } else {
                  const raw = rowDetail?.raw ?? '';
                  const parsed = parseStrictNumeric(raw);
                  const hasRaw = parsed.state !== 'empty';
                  const numericDisplay = hasRaw
                    ? `${row.unitPrefix ? `${row.unitPrefix} ` : ''}${raw.trim()}${row.unitSuffix ? ` ${row.unitSuffix}` : ''}`
                    : null;

                  yourCell = (
                    <div className="space-y-0.5">
                      <div className="font-mono tabular-nums">
                        {numericDisplay ? (
                          <span
                            className={
                              rowDetail?.numericCorrect
                                ? 'font-medium text-emerald-800'
                                : 'font-medium text-rose-800'
                            }
                          >
                            {numericDisplay}
                          </span>
                        ) : (
                          <span className="font-sans italic text-slate-400">Unanswered</span>
                        )}
                      </div>
                      {parsed.state === 'invalid' && (
                        <div className="text-[11px] font-medium text-amber-800">
                          {parsed.hint}
                        </div>
                      )}
                    </div>
                  );

                  modelCell = (
                    <span className="font-mono font-medium text-emerald-800 tabular-nums">
                      {formatNumericWithUnits(
                        row.correctValue,
                        row.unitPrefix,
                        row.unitSuffix,
                        row.tolerance,
                      )}
                    </span>
                  );
                }

                const marksColorClass =
                  status === 'correct'
                    ? 'text-emerald-700'
                    : status === 'partial'
                      ? 'text-sky-700'
                      : status === 'wrong'
                        ? 'text-rose-700'
                        : 'text-slate-500';

                return (
                  <tr
                    key={row.id}
                    className={
                      row.kind === 'total'
                        ? 'bg-slate-50/80 font-semibold'
                        : row.kind === 'subtotal'
                          ? 'bg-slate-50/40 font-semibold'
                          : 'group hover:bg-slate-50/60'
                    }
                  >
                    <td
                      className={`sticky left-0 z-10 min-w-[150px] py-2.5 pr-3 align-top text-slate-900 shadow-[1px_0_0_0_#e2e8f0] ${
                        row.kind === 'total' || row.kind === 'subtotal'
                          ? 'bg-slate-50'
                          : 'bg-white group-hover:bg-slate-50'
                      } ${indentClass} ${isEmphasized ? 'font-semibold' : ''}`}
                    >
                      <RichText text={row.label} />
                    </td>
                    <td className="px-3 py-2.5 align-top">{yourCell}</td>
                    <td className="px-3 py-2.5 align-top">{modelCell}</td>
                    <td
                      className={`px-3 py-2.5 text-right align-top font-semibold tabular-nums whitespace-nowrap ${marksColorClass}`}
                    >
                      {rowDetail
                        ? `${formatScore(rowDetail.earnedMarks)} / ${formatScore(rowDetail.maxMarks)}`
                        : '—'}
                    </td>
                    <td className="py-2.5 pl-3 pr-3.5 align-top text-xs leading-relaxed text-slate-600">
                      {row.explanation ? <RichText text={row.explanation} /> : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function renderSubPartReview(
  part: SubPart,
  partIdx: number,
  partDetail: SubPartScoreDetail | undefined,
) {
  const status = partDetail?.status ?? 'unanswered';
  const badge = STATUS_BADGE[status];

  return (
    <div
      key={part.id}
      className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">
            {part.label ? (
              <RichText text={part.label} />
            ) : (
              <span>Part {getOptionLabel(partIdx, 'lower')}</span>
            )}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
          >
            {badge.label}
          </span>
        </div>

        {partDetail && (
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
            {formatScore(partDetail.earnedMarks)} / {formatScore(partDetail.maxMarks)} marks
          </span>
        )}
      </div>

      {part.kind === 'single-choice' && (
        <div className="space-y-2">
          {part.prompt && (
            <div className="text-sm text-slate-800">
              <RichText text={part.prompt} />
            </div>
          )}
          <ul className="space-y-1.5">
            {part.options.map((optText, optIdx) => {
              const label = getOptionLabel(optIdx);
              const isCorrectOpt = optIdx === part.correctIndex;
              const isUserChoice = partDetail?.selectedIndex === optIdx;
              const isWrongChoice = isUserChoice && !isCorrectOpt;

              let rowStyle = 'border-slate-200 bg-white text-slate-700';
              if (isCorrectOpt) {
                rowStyle = 'border-emerald-300 bg-emerald-50/80 text-emerald-950';
              } else if (isWrongChoice) {
                rowStyle = 'border-rose-300 bg-rose-50/80 text-rose-950';
              }

              return (
                <li
                  key={optIdx}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${rowStyle}`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span className="font-semibold">{label}.</span>
                    <span className="min-w-0 flex-1">
                      <RichText text={optText} />
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {isCorrectOpt && (
                      <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                        Correct
                      </span>
                    )}
                    {isUserChoice && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          isWrongChoice
                            ? 'border-rose-300 bg-rose-100 text-rose-900'
                            : 'border-emerald-300 bg-white text-emerald-900'
                        }`}
                      >
                        Your Answer
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {part.kind === 'select-blank' && (
        <SelectBlankReview
          template={part.template}
          blanks={part.blanks}
          details={partDetail?.blanks}
        />
      )}

      {part.kind === 'numeric' && (
        <div className="space-y-2">
          {part.prompt && (
            <div className="text-sm text-slate-800">
              <RichText text={part.prompt} />
            </div>
          )}
          <NumericComparison
            raw={partDetail?.raw ?? ''}
            correctValue={part.correctValue}
            tolerance={part.tolerance}
            unitPrefix={part.unitPrefix}
            unitSuffix={part.unitSuffix}
            isCorrect={status === 'correct'}
          />
        </div>
      )}

      {part.explanation && part.explanation.trim().length > 0 && (
        <div className="rounded-lg border border-[#b8d4e0] bg-[#e7f3f5]/60 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 sm:text-sm">
          <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#0a4a82]">
            <Lightbulb className="h-3.5 w-3.5 text-[#0f6cbf]" aria-hidden="true" />
            Part Explanation
          </div>
          <RichText text={part.explanation} />
        </div>
      )}
    </div>
  );
}

function renderMultiPartReview(question: MultiPartQuestion, detail: QuestionScoreDetail) {
  const detailById = new Map((detail.parts ?? []).map((p) => [p.id, p]));
  return (
    <div className="mt-4 space-y-3">
      {question.parts.map((part, idx) =>
        renderSubPartReview(part, idx, detailById.get(part.id)),
      )}
    </div>
  );
}

function renderSelectBlankQuestionReview(
  question: SelectBlankQuestion,
  detail: QuestionScoreDetail,
) {
  return (
    <div className="mt-4">
      <SelectBlankReview
        template={question.template}
        blanks={question.blanks}
        details={detail.blanks}
      />
    </div>
  );
}

function renderNumericQuestionReview(
  question: NumericQuestion,
  detail: QuestionScoreDetail,
) {
  return (
    <div className="mt-4 space-y-2">
      {question.label && (
        <div className="text-sm font-medium text-slate-800">
          <RichText text={question.label} />
        </div>
      )}
      <NumericComparison
        raw={detail.raw ?? ''}
        correctValue={question.correctValue}
        tolerance={question.tolerance}
        unitPrefix={question.unitPrefix}
        unitSuffix={question.unitSuffix}
        isCorrect={detail.status === 'correct'}
      />
    </div>
  );
}

export function ResultView({
  entry,
  historySaveWarning,
  leaderboardOutcome,
  onRetakeExam,
  onPracticeWrongUnanswered,
  onLoadNewExam,
  onViewLeaderboard,
  onOpenGuide,
}: ResultViewProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [hoverLookupEnabled, setHoverLookupEnabled] = useState<boolean>(() =>
    loadHoverLookupPreference(),
  );
  const [canHover, setCanHover] = useState<boolean>(() => supportsFineHoverPointer());
  const reviewSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const syncHoverSupport = () => {
      setCanHover(supportsFineHoverPointer());
    };
    syncHoverSupport();

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mqls = [
      window.matchMedia('(hover: hover) and (pointer: fine)'),
      window.matchMedia('(pointer: coarse)'),
    ];
    for (const mql of mqls) {
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', syncHoverSupport);
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(syncHoverSupport);
      }
    }
    return () => {
      for (const mql of mqls) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', syncHoverSupport);
        } else if (typeof mql.removeListener === 'function') {
          mql.removeListener(syncHoverSupport);
        }
      }
    };
  }, []);

  const toggleHoverLookup = () => {
    setHoverLookupEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(HOVER_LOOKUP_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  };

  const { exam, flaggedIds, result, overrides, timeTakenSeconds } = entry;
  const flaggedSet = useMemo(() => new Set(flaggedIds), [flaggedIds]);

  const reviewedItems = useMemo(
    () =>
      exam.questions.map((question, idx) => {
        const scoreDetail = result.questionScores[question.id];
        return {
          question,
          displayIndex: idx + 1,
          detail: scoreDetail,
          status: scoreDetail?.status ?? ('unanswered' as ScoreStatus),
          isFlagged: flaggedSet.has(question.id),
        };
      }),
    [exam.questions, result.questionScores, flaggedSet],
  );

  const filterCounts = useMemo(
    () => ({
      all: reviewedItems.length,
      wrong: result.wrong,
      partial: result.partial,
      unanswered: result.unanswered,
      flagged: reviewedItems.filter((item) => item.isFlagged).length,
      correct: result.correct,
    }),
    [reviewedItems, result.wrong, result.partial, result.unanswered, result.correct],
  );

  const filteredItems = useMemo(() => {
    switch (filter) {
      case 'wrong':
        return reviewedItems.filter((item) => item.status === 'wrong');
      case 'partial':
        return reviewedItems.filter((item) => item.status === 'partial');
      case 'unanswered':
        return reviewedItems.filter((item) => item.status === 'unanswered');
      case 'flagged':
        return reviewedItems.filter((item) => item.isFlagged);
      case 'correct':
        return reviewedItems.filter((item) => item.status === 'correct');
      case 'all':
      default:
        return reviewedItems;
    }
  }, [reviewedItems, filter]);

  const retryableCount = result.wrong + result.partial + result.unanswered;

  const filterTabs: Array<{ id: ReviewFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: filterCounts.all },
    { id: 'correct', label: 'Correct', count: filterCounts.correct },
    { id: 'partial', label: 'Partial', count: filterCounts.partial },
    { id: 'wrong', label: 'Wrong', count: filterCounts.wrong },
    { id: 'unanswered', label: 'Unanswered', count: filterCounts.unanswered },
    { id: 'flagged', label: 'Flagged', count: filterCounts.flagged },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#f4f5f7] text-[#212529]">
      {/* Header (ICAB Logo Red) */}
      <header className="icab-red-banner border-b-2 border-[#640508] text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-4 px-4 py-5 sm:px-6">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-white/25 bg-[#00629E] px-2.5 py-0.5 text-xs font-semibold text-white">
                Attempt Result
              </span>
              {entry.isRetryAttempt && (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
                  Retry Attempt
                </span>
              )}
              {exam.keyStatus === 'unofficial-ai' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
                  <AlertTriangle className="h-3 w-3 text-amber-700" aria-hidden="true" />
                  Unofficial AI Key
                </span>
              )}
              {exam.keyStatus === 'official' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
                  Official Key (Gemini)
                </span>
              )}
              <span className="text-xs text-white/85">
                Submitted {formatTimestamp(entry.submittedAt)}
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              {exam.examTitle}
            </h1>
            <p className="text-xs text-white/85 tabular-nums">
              Duration limit: {overrides.durationMinutes} min · Pass mark:{' '}
              {formatScore(result.passPercentage)}%
            </p>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onRetakeExam(entry)}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/20 bg-[#00629E] px-3.5 py-2 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-[#004F81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retake Exam
            </button>

            {retryableCount > 0 && (
              <button
                type="button"
                onClick={() => onPracticeWrongUnanswered(entry)}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-amber-100 px-3.5 py-2 text-sm font-semibold text-amber-950 transition-colors hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Practice Wrong, Partial &amp; Unanswered ({retryableCount})
              </button>
            )}

            <button
              type="button"
              onClick={onLoadNewExam}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/35 bg-white/10 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <FolderOpen className="h-4 w-4 text-white/90" aria-hidden="true" />
              Back to Exams
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 pb-12 pt-6 sm:px-6">
        {/* Auto-submit Banner */}
        {entry.autoSubmittedReason && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm text-amber-950"
          >
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <strong className="font-semibold">Time expired — Attempt auto-submitted.</strong>{' '}
              {entry.autoSubmittedReason === 'expired-on-reload'
                ? 'The wall-clock Deadline passed while you were away, so your saved Answers were graded automatically.'
                : 'Your saved Answers were submitted automatically when the timer reached 00:00.'}
            </div>
          </div>
        )}

        {/* Non-blocking History Save Warning */}
        {historySaveWarning && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs text-slate-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>{historySaveWarning}</span>
          </div>
        )}

        {/* Leaderboard Qualification / Rank Update Notice */}
        {leaderboardOutcome && leaderboardOutcome.status !== 'ineligible' && (
          <div
            role="status"
            aria-label="Course Leaderboard status"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
              leaderboardOutcome.status === 'below-threshold'
                ? 'border-slate-200 bg-white text-slate-700'
                : 'border-emerald-200 bg-emerald-50/80 text-emerald-950'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Trophy
                className={`h-4 w-4 shrink-0 ${
                  leaderboardOutcome.status === 'below-threshold'
                    ? 'text-slate-400'
                    : 'text-emerald-700'
                }`}
                aria-hidden="true"
              />
              <span>{leaderboardOutcome.message}</span>
            </div>
            {onViewLeaderboard && (
              <button
                type="button"
                onClick={onViewLeaderboard}
                className="icab-btn-dynamic icab-glass-blue inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-200" aria-hidden="true" />
                View Leaderboard
              </button>
            )}
          </div>
        )}

        {/* Post-submission Answer Key / AI Warning Notice */}
        {exam.keyStatus === 'unofficial-ai' && (
          <div
            role="note"
            aria-label="AI-generated answer key warning"
            className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm text-amber-950 shadow-2xs"
          >
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="font-semibold text-amber-950">
                AI-Generated Results &amp; Solutions
              </p>
              <p className="text-xs leading-relaxed text-amber-900 sm:text-sm">
                The answers, scores, and explanations shown here are AI-generated. Please
                refer to the official ICAB answer sheet or study materials to verify your
                results.
              </p>
            </div>
          </div>
        )}

        {exam.keyStatus === 'official' && (
          <div
            role="note"
            aria-label="Official answer key note"
            className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-sm text-sky-950"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#00629E]"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="font-semibold text-sky-950">
                Official Answer Key (Extracted via Gemini)
              </p>
              <p className="text-xs leading-relaxed text-sky-900">
                These answers were extracted from an official answer sheet using Gemini.
                Please cross-check with the original official answer sheet if anything
                looks unexpected.
              </p>
            </div>
          </div>
        )}

        {/* Score Summary Cards */}
        <section
          aria-label="Score Summary"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7"
        >
          <div className="col-span-2 rounded-xl border border-[#b8d4e0] bg-white p-4 shadow-2xs sm:col-span-3 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">Score</span>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                  result.passed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {result.passed
                  ? `Passed >= ${formatScore(result.passPercentage)}%`
                  : `Below ${formatScore(result.passPercentage)}%`}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-2 tabular-nums">
              <span className="text-3xl font-bold tracking-tight text-[#0a4a82]">
                {formatScore(result.earnedMarks)}
              </span>
              <span className="text-base font-medium text-slate-500">
                / {formatScore(result.totalMarks)}
              </span>
              <span className="text-sm font-semibold text-slate-700">
                ({formatPercentage(result.percentage)})
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Correct
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
              {result.correct}
            </div>
          </div>

          <div className="rounded-xl border border-sky-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-1.5 text-xs font-medium text-sky-700">
              <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
              Partial
            </div>
            <div className="mt-1 text-2xl font-bold text-sky-700 tabular-nums">
              {result.partial}
            </div>
          </div>

          <div className="rounded-xl border border-rose-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Wrong
            </div>
            <div className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
              {result.wrong}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Unanswered
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-800 tabular-nums">
              {result.unanswered}
            </div>
          </div>

          <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between gap-1 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Target className="h-3.5 w-3.5 text-[#0f6cbf]" aria-hidden="true" />
                Accuracy
              </span>
              <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {formatElapsedDuration(timeTakenSeconds)}
              </span>
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
              {formatAccuracy(result.accuracy)}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {result.attempted} attempted · by marks
            </p>
          </div>
        </section>

        {/* Section-wise Breakdown Table (when >= 2 sections) */}
        {result.bySection.length > 1 && (
          <BreakdownTable
            title="Section Breakdown"
            groupColumnLabel="Section"
            rows={result.bySection}
          />
        )}

        {/* Subject-wise Breakdown Table */}
        <BreakdownTable
          title="Subject Breakdown"
          groupColumnLabel="Subject"
          rows={result.bySubject}
        />

        {/* Detailed Question Review */}
        <section
          ref={reviewSectionRef}
          aria-label="Detailed Question Review"
          className="space-y-4"
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">
                Detailed Question Review
              </h2>

              {/* Filter Pills */}
            <div
              role="group"
              aria-label="Filter reviewed Questions"
              className="flex flex-wrap items-center gap-1.5"
            >
              {filterTabs.map((tab) => {
                const isActive = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf] ${
                      isActive
                        ? 'border-[#0f6cbf] bg-[#0f6cbf] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${
                        isActive
                          ? 'bg-[#0c589c] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">
                {canHover
                  ? 'Tip: Hover any word or acronym for an instant lookup, or highlight any phrase/sentence.'
                  : 'Tip: Highlight any word, acronym, or phrase for an instant lookup.'}
              </p>
              {canHover && (
                <button
                  type="button"
                  aria-pressed={hoverLookupEnabled}
                  onClick={toggleHoverLookup}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf] ${
                    hoverLookupEnabled
                      ? 'border-sky-200 bg-sky-50 text-[#0a4a82] hover:bg-sky-100'
                      : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      hoverLookupEnabled ? 'bg-[#0f6cbf]' : 'bg-slate-300'
                    }`}
                  />
                  <span>Hover Look Up: {hoverLookupEnabled ? 'On' : 'Off'}</span>
                </button>
              )}
            </div>
            {exam.keyStatus === 'unofficial-ai' && (
              <p className="text-xs text-amber-900">
                Note: Solutions and answer keys below are AI-generated — always confirm
                critical points against the official answer sheet.
              </p>
            )}
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                No Questions match the “{filterTabs.find((t) => t.id === filter)?.label}” filter.
              </p>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-3 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Show All Questions
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredItems.map(({ question, displayIndex, detail, status, isFlagged }) => {
                const badge = STATUS_BADGE[status];
                const exhibits = resolveQuestionExhibits(question, exam.exhibits);

                return (
                  <article
                    key={question.id}
                    aria-label={`Review Question ${displayIndex}`}
                    data-lookup-subject={question.subject}
                    data-lookup-question-id={String(question.id)}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-6"
                  >
                    {/* Header badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-md bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white tabular-nums">
                          Q{displayIndex}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getSubjectBadgeClass(question.subject)}`}
                        >
                          {question.subject}
                        </span>
                        {question.section && (
                          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            {question.section}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {isFlagged && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                            <Flag
                              className="h-3 w-3 fill-amber-500 text-amber-600"
                              aria-hidden="true"
                            />
                            Flagged
                          </span>
                        )}
                      </div>

                      {detail && (
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-800 tabular-nums">
                          {formatScore(detail.earnedMarks)} / {formatScore(detail.maxMarks)}{' '}
                          {detail.maxMarks === 1 ? 'mark' : 'marks'}
                        </span>
                      )}
                    </div>

                    <div className="exam-reading-font">
                      {/* Non-scenario Exhibit Context */}
                      {question.kind !== 'scenario' && exhibits.length > 0 && (
                      <div className="mt-4">
                        <ExhibitBlockList exhibits={exhibits} />
                      </div>
                    )}

                    {/* Question Stem */}
                    <div className="mt-3.5 max-w-[74ch] text-base font-medium leading-relaxed text-slate-900">
                      <RichText text={question.question} />
                    </div>

                    {/* Non-scenario Question Financial Tables */}
                    {question.kind !== 'scenario' &&
                      question.tables &&
                      question.tables.length > 0 && (
                        <div className="mt-4 space-y-3">
                          {question.tables.map((table, tblIdx) => (
                            <FinancialTable key={table.id ?? tblIdx} table={table} />
                          ))}
                        </div>
                      )}

                    {/* Question Type Specific Review Body */}
                    {question.kind === 'single-choice' && detail && (
                      <ul className="mt-4 space-y-2">
                        {question.options.map((optText, optIdx) => {
                          const label = getOptionLabel(optIdx);
                          const isCorrectOpt = optIdx === question.correctIndex;
                          const isUserChoice = detail.selectedIndex === optIdx;
                          const isWrongChoice = isUserChoice && !isCorrectOpt;

                          let rowStyle = 'border-slate-200 bg-white text-slate-700';
                          let badgeStyle = 'border-slate-300 bg-slate-50 text-slate-700';

                          if (isCorrectOpt) {
                            rowStyle = 'border-emerald-300 bg-emerald-50/80 text-emerald-950';
                            badgeStyle = 'border-emerald-600 bg-emerald-600 text-white';
                          } else if (isWrongChoice) {
                            rowStyle = 'border-rose-300 bg-rose-50/80 text-rose-950';
                            badgeStyle = 'border-rose-600 bg-rose-600 text-white';
                          }

                          return (
                            <li
                              key={optIdx}
                              className={`flex flex-wrap items-start justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed ${rowStyle}`}
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-3">
                                <span
                                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${badgeStyle}`}
                                >
                                  {label}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <RichText text={optText} />
                                </span>
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                {isCorrectOpt && (
                                  <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                                    Correct
                                  </span>
                                )}
                                {isUserChoice && (
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                      isWrongChoice
                                        ? 'border-rose-300 bg-rose-100 text-rose-900'
                                        : 'border-emerald-300 bg-white text-emerald-900'
                                    }`}
                                  >
                                    Your Answer
                                  </span>
                                )}
                                {isWrongChoice && (
                                  <span className="inline-flex items-center rounded-full border border-rose-300 bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                                    Wrong
                                  </span>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {question.kind === 'multiple-response' && detail && (
                      <ul className="mt-4 space-y-2">
                        {question.options.map((optText, optIdx) => {
                          const label = getOptionLabel(optIdx);
                          const isCorrectOpt = question.correctIndices.includes(optIdx);
                          const isPicked = (detail.selectedIndices ?? []).includes(optIdx);
                          const isCorrectPick = isCorrectOpt && isPicked;
                          const isMissed = isCorrectOpt && !isPicked;
                          const isWrongPick = !isCorrectOpt && isPicked;

                          let rowStyle = 'border-slate-200 bg-white text-slate-700';
                          let badgeStyle = 'border-slate-300 bg-slate-50 text-slate-700';

                          if (isCorrectPick) {
                            rowStyle = 'border-emerald-300 bg-emerald-50/80 text-emerald-950';
                            badgeStyle = 'border-emerald-600 bg-emerald-600 text-white';
                          } else if (isMissed) {
                            rowStyle =
                              'border-emerald-300 border-dashed bg-emerald-50/40 text-emerald-950';
                            badgeStyle = 'border-emerald-500 bg-white text-emerald-700';
                          } else if (isWrongPick) {
                            rowStyle = 'border-rose-300 bg-rose-50/80 text-rose-950';
                            badgeStyle = 'border-rose-600 bg-rose-600 text-white';
                          }

                          return (
                            <li
                              key={optIdx}
                              className={`flex flex-wrap items-start justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed ${rowStyle}`}
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-3">
                                <span
                                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold ${badgeStyle}`}
                                >
                                  {isCorrectPick ? (
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    label
                                  )}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <RichText text={optText} />
                                </span>
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                {isCorrectOpt && (
                                  <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                                    Correct
                                  </span>
                                )}
                                {isCorrectPick && (
                                  <span className="inline-flex items-center rounded-full border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                                    Your Pick
                                  </span>
                                )}
                                {isMissed && (
                                  <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                                    Missed
                                  </span>
                                )}
                                {isWrongPick && (
                                  <span className="inline-flex items-center rounded-full border border-rose-300 bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                                    Wrongly Picked
                                  </span>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {question.kind === 'multi-part' &&
                      detail &&
                      renderMultiPartReview(question, detail)}

                    {question.kind === 'select-blank' &&
                      detail &&
                      renderSelectBlankQuestionReview(question, detail)}

                    {question.kind === 'numeric' &&
                      detail &&
                      renderNumericQuestionReview(question, detail)}

                    {question.kind === 'scenario' && detail && (
                      <ScenarioReviewBody
                        question={question}
                        detail={detail}
                        exhibits={exhibits}
                      />
                    )}

                    {/* Question-level Explanation Box */}
                    {question.explanation && question.explanation.trim().length > 0 && (
                      <div className="mt-4 rounded-lg border border-[#b8d4e0] bg-[#e7f3f5]/60 px-4 py-3 text-sm leading-relaxed text-slate-800">
                        <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#0a4a82]">
                          <Lightbulb className="h-3.5 w-3.5 text-[#0f6cbf]" aria-hidden="true" />
                          Explanation
                        </div>
                        <RichText text={question.explanation} />
                      </div>
                    )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <Suspense fallback={null}>
        <LazySelectionLookupPopover
          containerRef={reviewSectionRef}
          hoverEnabled={hoverLookupEnabled}
        />
      </Suspense>
      <AppFooter maxWidthClass="max-w-6xl" onOpenGuide={onOpenGuide} />
    </div>
  );
}
