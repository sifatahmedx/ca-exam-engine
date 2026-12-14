import { useState } from 'react';
import {
  AlertTriangle,
  BookOpenText,
  CheckCircle2,
  CircleDot,
  ClipboardList,
  Eraser,
  Flag,
} from 'lucide-react';
import { parseStrictNumeric } from '../domain/numeric';
import type {
  AnswerValue,
  AttemptProFormaRow,
  AttemptQuestion,
  Exhibit,
  ProFormaRowAnswer,
} from '../domain/types';
import { formatScore } from '../utils/format';
import { getSubjectBadgeClass } from '../utils/subjects';
import { FinancialTable } from './FinancialTable';
import { isQuestionAnswered, isQuestionPartiallyAnswered } from './QuestionCard';
import { RichText } from './RichText';

export type AttemptScenarioQuestion = Extract<AttemptQuestion, { kind: 'scenario' }>;

export interface ScenarioWorkspaceProps {
  question: AttemptScenarioQuestion;
  displayIndex: number;
  examExhibits?: Exhibit[];
  answer: AnswerValue | undefined;
  isFlagged: boolean;
  onAnswerChange: (questionId: number, answer: AnswerValue) => void;
  onClearAnswer: (questionId: number) => void;
  onToggleFlag: (questionId: number) => void;
}

const INDENT_CLASS: Record<0 | 1 | 2, string> = {
  0: 'pl-3',
  1: 'pl-7',
  2: 'pl-11',
};

export function resolveScenarioExhibits(
  question: AttemptScenarioQuestion,
  examExhibits?: Exhibit[],
): Exhibit[] {
  const result: Exhibit[] = [];
  const seenIds = new Set<string>();
  const examExhibitMap = new Map((examExhibits ?? []).map((ex) => [ex.id, ex]));

  const refIds: string[] = [];
  if (question.exhibitId) refIds.push(question.exhibitId);
  for (const id of question.exhibitIds ?? []) {
    refIds.push(id);
  }

  for (const id of refIds) {
    if (seenIds.has(id)) continue;
    const found = examExhibitMap.get(id);
    if (found) {
      seenIds.add(id);
      result.push(found);
    }
  }

  for (const exhibit of question.exhibits ?? []) {
    if (seenIds.has(exhibit.id)) continue;
    seenIds.add(exhibit.id);
    result.push(exhibit);
  }

  return result;
}

function getProFormaNumericBorderClass(kind: 'numeric' | 'subtotal' | 'total'): string {
  switch (kind) {
    case 'subtotal':
      return 'border-t border-b border-slate-400 bg-slate-50/70 font-semibold text-slate-900';
    case 'total':
      return 'border-t border-slate-500 border-b-4 border-double border-slate-800 bg-slate-50 font-bold text-slate-950';
    case 'numeric':
    default:
      return 'border-b border-slate-100 text-slate-800';
  }
}

interface ProFormaNumericFieldProps {
  ariaLabel: string;
  raw: string;
  unitPrefix?: string;
  unitSuffix?: string;
  emphasize?: boolean;
  onChangeRaw: (nextRaw: string) => void;
}

function ProFormaNumericField({
  ariaLabel,
  raw,
  unitPrefix,
  unitSuffix,
  emphasize = false,
  onChangeRaw,
}: ProFormaNumericFieldProps) {
  const parsed = parseStrictNumeric(raw);
  const isInvalid = parsed.state === 'invalid';

  return (
    <div className="flex flex-col items-end gap-1">
      <div
        className={`flex items-center overflow-hidden rounded-md border bg-white focus-within:ring-2 ${
          isInvalid
            ? 'border-amber-400 focus-within:border-amber-500 focus-within:ring-amber-100'
            : 'border-slate-300 focus-within:border-indigo-600 focus-within:ring-indigo-100'
        }`}
      >
        {unitPrefix && (
          <span className="border-r border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-600">
            {unitPrefix}
          </span>
        )}
        <input
          type="text"
          inputMode="decimal"
          aria-label={ariaLabel}
          aria-invalid={isInvalid}
          value={raw}
          onChange={(e) => onChangeRaw(e.target.value)}
          placeholder="0"
          className={`w-32 px-2.5 py-1.5 text-right font-mono text-sm tabular-nums placeholder:text-slate-300 focus:outline-none sm:w-36 ${
            emphasize ? 'font-bold text-slate-950' : 'text-slate-900'
          }`}
        />
        {unitSuffix && (
          <span className="border-l border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-600">
            {unitSuffix}
          </span>
        )}
      </div>
      {isInvalid && (
        <p
          role="alert"
          className="inline-flex max-w-64 items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-left text-[11px] font-medium text-amber-900"
        >
          <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" aria-hidden="true" />
          <span>{parsed.hint}</span>
        </p>
      )}
    </div>
  );
}

/**
 * Split-pane workspace for CA Certificate Level scenario questions (exhibits on left,
 * interactive Pro-forma Statement on right) with a mobile tab switcher (< lg).
 */
export function ScenarioWorkspace({
  question,
  displayIndex,
  examExhibits,
  answer,
  isFlagged,
  onAnswerChange,
  onClearAnswer,
  onToggleFlag,
}: ScenarioWorkspaceProps) {
  const [mobileTab, setMobileTab] = useState<'exhibits' | 'proforma'>('exhibits');

  const exhibits = resolveScenarioExhibits(question, examExhibits);
  const rowsMap: Record<string, ProFormaRowAnswer> =
    answer?.kind === 'scenario' ? answer.rows : {};

  const complete = isQuestionAnswered(question, answer);
  const partial = isQuestionPartiallyAnswered(question, answer);
  const hasAnyAnswer = complete || partial;

  const interactiveRows = question.proForma.rows.filter(
    (row) => row.kind !== 'section-header' && row.kind !== 'note',
  );
  const filledInteractiveCount = interactiveRows.filter((row) => {
    const rowAns = rowsMap[row.id];
    if (!rowAns) return false;
    if (rowAns.kind === 'dropdown') {
      return typeof rowAns.selectedIndex === 'number';
    }
    if (rowAns.kind === 'dropdown-numeric') {
      return (
        typeof rowAns.selectedIndex === 'number' ||
        parseStrictNumeric(rowAns.raw).state !== 'empty'
      );
    }
    return parseStrictNumeric(rowAns.raw).state !== 'empty';
  }).length;

  function updateRowAnswer(rowId: string, nextRowAnswer: ProFormaRowAnswer) {
    onAnswerChange(question.id, {
      kind: 'scenario',
      rows: {
        ...rowsMap,
        [rowId]: nextRowAnswer,
      },
    });
  }

  function renderProFormaRow(row: AttemptProFormaRow) {
    const indentClass = INDENT_CLASS[row.indent ?? 0];

    if (row.kind === 'section-header') {
      return (
        <tr key={row.id} data-row-kind="section-header" className="bg-slate-100/80">
          <td
            colSpan={2}
            className={`py-2.5 pr-3 text-xs font-bold uppercase tracking-wide text-slate-800 ${indentClass}`}
          >
            <RichText text={row.label} />
          </td>
        </tr>
      );
    }

    if (row.kind === 'note') {
      return (
        <tr key={row.id} data-row-kind="note" className="border-b border-slate-100 bg-slate-50/40">
          <td className={`py-2 pr-3 text-xs italic text-slate-600 sm:text-sm ${indentClass}`}>
            <RichText text={row.label} />
          </td>
          <td className="px-3 py-2 text-right text-xs text-slate-600 tabular-nums sm:text-sm">
            {row.value ? <RichText text={row.value} /> : null}
          </td>
        </tr>
      );
    }

    const rowAnswer = rowsMap[row.id];

    if (row.kind === 'dropdown') {
      const selected =
        rowAnswer?.kind === 'dropdown' && typeof rowAnswer.selectedIndex === 'number'
          ? String(rowAnswer.selectedIndex)
          : '';

      return (
        <tr key={row.id} data-row-kind="dropdown" className="border-b border-slate-100">
          <td className={`py-2.5 pr-3 align-middle text-sm text-slate-800 ${indentClass}`}>
            <RichText text={row.label} />
          </td>
          <td className="px-3 py-2.5 text-right align-middle">
            <select
              aria-label={row.label}
              value={selected}
              onChange={(e) => {
                const val = e.target.value;
                updateRowAnswer(row.id, {
                  kind: 'dropdown',
                  selectedIndex: val === '' ? null : Number(val),
                });
              }}
              className="w-full max-w-52 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="">Select…</option>
              {row.options.map((opt, optIdx) => (
                <option key={optIdx} value={String(optIdx)}>
                  {opt}
                </option>
              ))}
            </select>
          </td>
        </tr>
      );
    }

    if (row.kind === 'dropdown-numeric') {
      const currentSelected =
        rowAnswer?.kind === 'dropdown-numeric' ? rowAnswer.selectedIndex ?? null : null;
      const currentRaw = rowAnswer?.kind === 'dropdown-numeric' ? rowAnswer.raw : '';

      return (
        <tr
          key={row.id}
          data-row-kind="dropdown-numeric"
          className="border-b border-slate-100"
        >
          <td className={`py-2.5 pr-3 align-top text-sm text-slate-800 ${indentClass}`}>
            <div className="space-y-1.5">
              <div>
                <RichText text={row.label} />
              </div>
              <select
                aria-label={`${row.label} selection`}
                value={currentSelected !== null ? String(currentSelected) : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  updateRowAnswer(row.id, {
                    kind: 'dropdown-numeric',
                    selectedIndex: val === '' ? null : Number(val),
                    raw: currentRaw,
                  });
                }}
                className="w-full max-w-56 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                <option value="">Select…</option>
                {row.options.map((opt, optIdx) => (
                  <option key={optIdx} value={String(optIdx)}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </td>
          <td className="px-3 py-2.5 text-right align-top">
            <ProFormaNumericField
              ariaLabel={`${row.label} amount`}
              raw={currentRaw}
              unitPrefix={row.unitPrefix}
              unitSuffix={row.unitSuffix}
              onChangeRaw={(nextRaw) =>
                updateRowAnswer(row.id, {
                  kind: 'dropdown-numeric',
                  selectedIndex: currentSelected,
                  raw: nextRaw,
                })
              }
            />
          </td>
        </tr>
      );
    }

    // numeric | subtotal | total
    const raw =
      rowAnswer &&
      (rowAnswer.kind === 'numeric' ||
        rowAnswer.kind === 'subtotal' ||
        rowAnswer.kind === 'total')
        ? rowAnswer.raw
        : '';
    const borderClass = getProFormaNumericBorderClass(row.kind);

    return (
      <tr key={row.id} data-row-kind={row.kind}>
        <td className={`py-2.5 pr-3 align-middle text-sm ${indentClass} ${borderClass}`}>
          <RichText text={row.label} />
        </td>
        <td className={`px-3 py-2.5 text-right align-middle ${borderClass}`}>
          <ProFormaNumericField
            ariaLabel={row.label}
            raw={raw}
            unitPrefix={row.unitPrefix}
            unitSuffix={row.unitSuffix}
            emphasize={row.kind === 'subtotal' || row.kind === 'total'}
            onChangeRaw={(nextRaw) =>
              updateRowAnswer(row.id, { kind: row.kind, raw: nextRaw })
            }
          />
        </td>
      </tr>
    );
  }

  return (
    <article
      id={`question-${question.id}`}
      aria-label={`Question ${displayIndex}`}
      className={`scroll-mt-36 rounded-xl border bg-white p-4 shadow-2xs transition-colors sm:p-6 ${
        isFlagged
          ? 'border-amber-300 ring-1 ring-amber-200/70'
          : complete
            ? 'border-emerald-200'
            : partial
              ? 'border-sky-200'
              : 'border-slate-200'
      }`}
    >
      {/* Question Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white tabular-nums">
            Q{displayIndex}
          </span>
          {question.id !== displayIndex && (
            <span className="text-xs text-slate-500 tabular-nums">
              (Orig. #{question.id})
            </span>
          )}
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
          <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800 tabular-nums">
            {formatScore(question.marks)} {question.marks === 1 ? 'mark' : 'marks'}
          </span>
        </div>

        <button
          type="button"
          aria-pressed={isFlagged}
          onClick={() => onToggleFlag(question.id)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
            isFlagged
              ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Flag
            className={`h-3.5 w-3.5 ${isFlagged ? 'fill-amber-500 text-amber-600' : ''}`}
            aria-hidden="true"
          />
          {isFlagged ? 'Flagged' : 'Flag'}
        </button>
      </div>

      {/* Scenario Prompt */}
      <div className="mt-3.5 max-w-[76ch] text-base font-medium leading-relaxed text-slate-900">
        <RichText text={question.question} />
      </div>

      {/* Mobile Tab Switcher (< lg) */}
      <div
        role="tablist"
        aria-label="Scenario workspace views"
        className="mt-4 grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-100 p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'exhibits'}
          onClick={() => setMobileTab('exhibits')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
            mobileTab === 'exhibits'
              ? 'bg-white text-slate-900 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BookOpenText className="h-3.5 w-3.5" aria-hidden="true" />
          Exhibits ({exhibits.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'proforma'}
          onClick={() => setMobileTab('proforma')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
            mobileTab === 'proforma'
              ? 'bg-white text-slate-900 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
          Pro-forma Statement
        </button>
      </div>

      {/* Split Pane Workspace */}
      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Pane: Exhibits */}
        <section
          aria-label="Scenario exhibits"
          className={`space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 lg:col-span-6 lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto ${
            mobileTab === 'exhibits' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <BookOpenText className="h-4 w-4 text-indigo-700" aria-hidden="true" />
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              Exhibits &amp; Additional Information
            </h3>
          </div>

          {exhibits.length === 0 && (!question.tables || question.tables.length === 0) ? (
            <p className="text-sm text-slate-500">No exhibits attached to this scenario.</p>
          ) : (
            <div className="space-y-4">
              {exhibits.map((exhibit, exIdx) => (
                <div
                  key={exhibit.id}
                  className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs"
                >
                  {exhibit.title && (
                    <h4 className="text-sm font-bold text-slate-900">
                      <RichText text={exhibit.title} />
                    </h4>
                  )}
                  {!exhibit.title && (
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Exhibit {exIdx + 1}
                    </h4>
                  )}
                  {exhibit.text && (
                    <div className="text-sm leading-relaxed text-slate-700">
                      <RichText text={exhibit.text} />
                    </div>
                  )}
                  {exhibit.tables?.map((table, tblIdx) => (
                    <FinancialTable key={table.id ?? tblIdx} table={table} />
                  ))}
                  {exhibit.notes && exhibit.notes.length > 0 && (
                    <ul className="space-y-1.5 border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                      {exhibit.notes.map((note, noteIdx) => (
                        <li key={noteIdx}>
                          <RichText text={note} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}

              {question.tables?.map((table, tblIdx) => (
                <FinancialTable key={table.id ?? `q-tbl-${tblIdx}`} table={table} />
              ))}
            </div>
          )}
        </section>

        {/* Right Pane: Interactive Pro-forma Statement */}
        <section
          aria-label="Pro-forma statement"
          className={`space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 lg:col-span-6 lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto ${
            mobileTab === 'proforma' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="border-b border-slate-200 pb-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                  <RichText text={question.proForma.title} />
                </h3>
                {question.proForma.subtitle && (
                  <p className="mt-0.5 text-xs text-slate-600">
                    <RichText text={question.proForma.subtitle} />
                  </p>
                )}
              </div>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 tabular-nums">
                {filledInteractiveCount} / {interactiveRows.length} filled
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Enter plain numbers without commas (use <code className="font-mono">-</code> for
              negatives/outflows). Enter all subtotals and totals manually.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700">
                  <th scope="col" className="py-2 pl-3 pr-3">
                    Line Item
                  </th>
                  <th scope="col" className="px-3 py-2 text-right">
                    {question.proForma.valueColumnHeader ? (
                      <RichText text={question.proForma.valueColumnHeader} />
                    ) : (
                      'Amount / Response'
                    )}
                  </th>
                </tr>
              </thead>
              <tbody>{question.proForma.rows.map(renderProFormaRow)}</tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Footer Status & Clear */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div>
          {complete ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              All statement lines filled
            </span>
          ) : partial ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700">
              <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
              In progress ({filledInteractiveCount} / {interactiveRows.length})
            </span>
          ) : (
            <span className="text-xs text-slate-500">
              {interactiveRows.length} interactive statement{' '}
              {interactiveRows.length === 1 ? 'line' : 'lines'}
            </span>
          )}
        </div>

        {hasAnyAnswer && (
          <button
            type="button"
            onClick={() => onClearAnswer(question.id)}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Scenario Answers
          </button>
        )}
      </div>
    </article>
  );
}
