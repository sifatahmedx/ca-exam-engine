import { useState } from 'react';
import {
  AlertTriangle,
  BookOpenText,
  CheckCircle2,
  CircleDot,
  ClipboardList,
} from 'lucide-react';
import { parseStrictNumeric } from '../domain/numeric';
import type {
  AnswerValue,
  AttemptProFormaRow,
  AttemptQuestion,
  Exhibit,
  ProFormaRowAnswer,
} from '../domain/types';
import { FinancialTable } from './FinancialTable';
import { MoodleQuestionMeta } from './MoodleQuestionMeta';
import { getQuestionStatus } from './QuestionCard';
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
      return 'border-t border-b border-[#adb5bd] bg-[#f8f9fa] font-semibold text-[#212529]';
    case 'total':
      return 'border-t border-[#6c757d] border-b-4 border-double border-[#212529] bg-[#f8f9fa] font-bold text-[#212529]';
    case 'numeric':
    default:
      return 'border-b border-[#dee2e6] text-[#212529]';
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
        className={`flex items-center overflow-hidden rounded-[3px] border bg-white focus-within:ring-2 ${
          isInvalid
            ? 'border-amber-500 focus-within:border-amber-600 focus-within:ring-amber-100'
            : 'border-[#8f959e] focus-within:border-[#0f6cbf] focus-within:ring-[#0f6cbf]/20'
        }`}
      >
        {unitPrefix && (
          <span className="border-r border-[#dee2e6] bg-[#f8f9fa] px-2 py-1 text-[11px] font-medium text-[#495057]">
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
          className={`w-24 px-2 py-1 text-right font-mono text-sm tabular-nums placeholder:text-[#adb5bd] focus:outline-none sm:w-32 ${
            emphasize ? 'font-bold text-[#212529]' : 'text-[#212529]'
          }`}
        />
        {unitSuffix && (
          <span className="border-l border-[#dee2e6] bg-[#f8f9fa] px-2 py-1 text-[11px] font-medium text-[#495057]">
            {unitSuffix}
          </span>
        )}
      </div>
      {isInvalid && (
        <p
          role="alert"
          className="inline-flex max-w-64 items-center gap-1 rounded-[3px] border border-amber-300 bg-amber-50 px-2 py-0.5 text-left text-[11px] font-medium text-amber-900"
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
 * interactive Pro-forma Statement on right) styled inside the Moodle ice-blue question box.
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

  const status = getQuestionStatus(question, answer);
  const complete = status === 'answered';
  const partial = status === 'partial';
  const hasAnyAnswer = status !== 'unanswered';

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
        <tr key={row.id} data-row-kind="section-header" className="bg-[#f1f3f5]">
          <td
            colSpan={2}
            className={`py-2 pr-3 text-xs font-bold uppercase tracking-wide text-[#212529] ${indentClass}`}
          >
            <RichText text={row.label} />
          </td>
        </tr>
      );
    }

    if (row.kind === 'note') {
      return (
        <tr key={row.id} data-row-kind="note" className="border-b border-[#dee2e6] bg-[#f8f9fa]">
          <td className={`py-2 pr-3 text-xs italic text-[#495057] sm:text-sm ${indentClass}`}>
            <RichText text={row.label} />
          </td>
          <td className="px-3 py-2 text-right text-xs text-[#495057] tabular-nums sm:text-sm">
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
        <tr key={row.id} data-row-kind="dropdown" className="border-b border-[#dee2e6]">
          <td className={`py-2 pr-3 align-middle text-sm text-[#212529] ${indentClass}`}>
            <RichText text={row.label} />
          </td>
          <td className="px-3 py-2 text-right align-middle">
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
              className="w-full max-w-48 rounded-[3px] border border-[#8f959e] bg-white px-2 py-1 text-sm text-[#212529] focus:border-[#0f6cbf] focus:outline-none focus:ring-2 focus:ring-[#0f6cbf]/20"
            >
              <option value="">Choose...</option>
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
          className="border-b border-[#dee2e6]"
        >
          <td className={`py-2 pr-3 align-top text-sm text-[#212529] ${indentClass}`}>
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
                className="w-full max-w-52 rounded-[3px] border border-[#8f959e] bg-white px-2 py-1 text-sm text-[#212529] focus:border-[#0f6cbf] focus:outline-none focus:ring-2 focus:ring-[#0f6cbf]/20"
              >
                <option value="">Choose...</option>
                {row.options.map((opt, optIdx) => (
                  <option key={optIdx} value={String(optIdx)}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </td>
          <td className="px-3 py-2 text-right align-top">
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
        <td className={`py-2 pr-3 align-middle text-sm ${indentClass} ${borderClass}`}>
          <RichText text={row.label} />
        </td>
        <td className={`px-3 py-2 text-right align-middle ${borderClass}`}>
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
      className="scroll-mt-24 space-y-2.5"
    >
      {/* Compact Horizontal Question Metadata Bar */}
      <MoodleQuestionMeta
        questionId={question.id}
        displayIndex={displayIndex}
        section={question.section}
        marks={question.marks}
        status={status}
        isFlagged={isFlagged}
        onToggleFlag={onToggleFlag}
        layout="bar"
      />

      {/* Moodle Ice-Blue Question Body */}
      <div className="exam-reading-font rounded-[3px] border border-[#cfe3e8] bg-[#e7f3f5] p-2.5 text-[#212529] sm:p-4">
        {/* Scenario Prompt */}
        <div className="max-w-[76ch] text-[14.5px] font-medium leading-[1.6] text-[#212529]">
          <RichText text={question.question} />
        </div>
        <p className="mt-1.5 text-xs text-[#495057]">
          Do not use any comma (,) in numeric fields; use{' '}
          <code className="font-mono">-</code> for negatives. Enter all subtotals and totals manually.
        </p>

        {/* Mobile / Tablet Tab Switcher (< lg) */}
        <div
          role="tablist"
          aria-label="Scenario workspace views"
          className="mt-3.5 grid grid-cols-2 rounded-[3px] border border-[#ced4da] bg-white p-1 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'exhibits'}
            onClick={() => setMobileTab('exhibits')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[2px] px-3 py-1.5 text-xs font-semibold transition-colors ${
              mobileTab === 'exhibits'
                ? 'bg-[#0f6cbf] text-white'
                : 'text-[#495057] hover:bg-[#f8f9fa] hover:text-[#212529]'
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
            className={`inline-flex items-center justify-center gap-1.5 rounded-[2px] px-3 py-1.5 text-xs font-semibold transition-colors ${
              mobileTab === 'proforma'
                ? 'bg-[#0f6cbf] text-white'
                : 'text-[#495057] hover:bg-[#f8f9fa] hover:text-[#212529]'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            Pro-forma Statement
          </button>
        </div>

        {/* Split Pane Workspace */}
        <div className="mt-3.5 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Pane: Exhibits */}
          <section
            aria-label="Scenario exhibits"
            className={`space-y-3 rounded-[3px] border border-[#ced4da] bg-white p-2.5 sm:p-4 lg:col-span-6 lg:max-h-[calc(100vh-13rem)] lg:overflow-y-auto ${
              mobileTab === 'exhibits' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center gap-2 border-b border-[#dee2e6] pb-2">
              <BookOpenText className="h-4 w-4 text-[#0f6cbf]" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#495057]">
                Exhibits &amp; Additional Information
              </h3>
            </div>

            {exhibits.length === 0 && (!question.tables || question.tables.length === 0) ? (
              <p className="text-sm text-[#6c757d]">No exhibits attached to this scenario.</p>
            ) : (
              <div className="space-y-4">
                {exhibits.map((exhibit, exIdx) => (
                  <div
                    key={exhibit.id}
                    className="space-y-2.5 border-b border-[#dee2e6] pb-3.5 last:border-b-0 last:pb-0"
                  >
                    {exhibit.title ? (
                      <h4 className="text-sm font-bold text-[#212529]">
                        <RichText text={exhibit.title} />
                      </h4>
                    ) : (
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-[#6c757d]">
                        Exhibit {exIdx + 1}
                      </h4>
                    )}
                    {exhibit.text && (
                      <div className="text-sm leading-relaxed text-[#212529]">
                        <RichText text={exhibit.text} />
                      </div>
                    )}
                    {exhibit.tables?.map((table, tblIdx) => (
                      <FinancialTable key={table.id ?? tblIdx} table={table} />
                    ))}
                    {exhibit.notes && exhibit.notes.length > 0 && (
                      <ul className="space-y-1.5 border-t border-[#dee2e6] pt-2 text-xs leading-relaxed text-[#495057] sm:text-sm">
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
            className={`space-y-3 rounded-[3px] border border-[#ced4da] bg-white p-2.5 sm:p-4 lg:col-span-6 lg:max-h-[calc(100vh-13rem)] lg:overflow-y-auto ${
              mobileTab === 'proforma' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="border-b border-[#dee2e6] pb-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#212529] sm:text-base">
                    <RichText text={question.proForma.title} />
                  </h3>
                  {question.proForma.subtitle && (
                    <p className="mt-0.5 text-xs text-[#495057]">
                      <RichText text={question.proForma.subtitle} />
                    </p>
                  )}
                </div>
                <span className="rounded-[2px] border border-[#dee2e6] bg-[#f8f9fa] px-2 py-0.5 text-xs font-medium text-[#495057] tabular-nums">
                  {filledInteractiveCount} / {interactiveRows.length} filled
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#adb5bd] bg-[#f8f9fa] text-xs font-semibold text-[#212529]">
                    <th scope="col" className="py-2 pl-3 pr-3">
                      Line Item
                    </th>
                    <th scope="col" className="px-3 py-2 text-right">
                      {question.proForma.valueColumnHeader ? (
                        <RichText text={question.proForma.valueColumnHeader} />
                      ) : (
                        'Tk.'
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
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 pt-1">
          <div>
            {complete ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#155724]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                All statement lines filled
              </span>
            ) : partial ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#856404]">
                <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
                In progress ({filledInteractiveCount} / {interactiveRows.length})
              </span>
            ) : (
              <span className="text-xs text-[#495057]">
                {interactiveRows.length} interactive statement{' '}
                {interactiveRows.length === 1 ? 'line' : 'lines'}
              </span>
            )}
          </div>

          {hasAnyAnswer && (
            <button
              type="button"
              onClick={() => onClearAnswer(question.id)}
              className="text-[13px] text-[#0f6cbf] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
            >
              Clear my choice
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
