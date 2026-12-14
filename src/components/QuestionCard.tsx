import { Fragment } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Eraser,
  FileText,
  Flag,
} from 'lucide-react';
import { parseStrictNumeric } from '../domain/numeric';
import { getOptionLabel } from '../domain/optionLabels';
import type {
  AnswerValue,
  AttemptQuestion,
  AttemptSelectBlankDef,
  AttemptSubPart,
  Exhibit,
  SubPartAnswer,
} from '../domain/types';
import { formatScore } from '../utils/format';
import { getSubjectBadgeClass } from '../utils/subjects';
import { FinancialTable } from './FinancialTable';
import { RichText } from './RichText';

export type NonScenarioAttemptQuestion = Exclude<AttemptQuestion, { kind: 'scenario' }>;

export interface QuestionCardProps {
  question: NonScenarioAttemptQuestion;
  displayIndex: number;
  answer: AnswerValue | undefined;
  isFlagged: boolean;
  onAnswerChange: (questionId: number, answer: AnswerValue) => void;
  onClearAnswer: (questionId: number) => void;
  onToggleFlag: (questionId: number) => void;
  examExhibits?: Exhibit[];
  resolvedExhibits?: Exhibit[];
}

function getSubPartCompletion(
  part: AttemptSubPart,
  partAnswer: SubPartAnswer | undefined,
): { complete: boolean; anyInput: boolean } {
  if (part.kind === 'single-choice') {
    const complete =
      partAnswer?.kind === 'single-choice' && typeof partAnswer.selectedIndex === 'number';
    return { complete, anyInput: complete };
  }

  if (part.kind === 'select-blank') {
    const blanksMap = partAnswer?.kind === 'select-blank' ? partAnswer.blanks : undefined;
    const filledCount = part.blanks.filter(
      (b) => typeof blanksMap?.[b.id] === 'number',
    ).length;
    return {
      complete: part.blanks.length > 0 && filledCount === part.blanks.length,
      anyInput: filledCount > 0,
    };
  }

  // numeric
  const raw = partAnswer?.kind === 'numeric' ? partAnswer.raw : '';
  const hasValue = parseStrictNumeric(raw).state !== 'empty';
  return { complete: hasValue, anyInput: hasValue };
}

function getQuestionCompletion(
  question: AttemptQuestion,
  answer: AnswerValue | undefined,
): { complete: boolean; partial: boolean } {
  switch (question.kind) {
    case 'single-choice': {
      const complete =
        answer?.kind === 'single-choice' && typeof answer.selectedIndex === 'number';
      return { complete, partial: false };
    }
    case 'multiple-response': {
      const selectedCount =
        answer?.kind === 'multiple-response' ? answer.selectedIndices.length : 0;
      const complete = selectedCount >= question.requiredSelections;
      const partial = selectedCount > 0 && selectedCount < question.requiredSelections;
      return { complete, partial };
    }
    case 'select-blank': {
      const blanksMap = answer?.kind === 'select-blank' ? answer.blanks : undefined;
      const filledCount = question.blanks.filter(
        (b) => typeof blanksMap?.[b.id] === 'number',
      ).length;
      const complete = question.blanks.length > 0 && filledCount === question.blanks.length;
      const partial = filledCount > 0 && filledCount < question.blanks.length;
      return { complete, partial };
    }
    case 'numeric': {
      const raw = answer?.kind === 'numeric' ? answer.raw : '';
      const complete = parseStrictNumeric(raw).state !== 'empty';
      return { complete, partial: false };
    }
    case 'multi-part': {
      const partsMap = answer?.kind === 'multi-part' ? answer.parts : undefined;
      const statuses = question.parts.map((part) =>
        getSubPartCompletion(part, partsMap?.[part.id]),
      );
      const complete = statuses.length > 0 && statuses.every((s) => s.complete);
      const anyInput = statuses.some((s) => s.anyInput);
      return { complete, partial: !complete && anyInput };
    }
    case 'scenario': {
      const rowsMap = answer?.kind === 'scenario' ? answer.rows : undefined;
      const interactiveRows = question.proForma.rows.filter(
        (row) => row.kind !== 'section-header' && row.kind !== 'note',
      );
      if (interactiveRows.length === 0) {
        return { complete: false, partial: false };
      }

      let allComplete = true;
      let anyInput = false;

      for (const row of interactiveRows) {
        const rowAns = rowsMap?.[row.id];
        if (row.kind === 'dropdown') {
          const hasSelection =
            rowAns?.kind === 'dropdown' && typeof rowAns.selectedIndex === 'number';
          if (hasSelection) anyInput = true;
          else allComplete = false;
        } else if (row.kind === 'dropdown-numeric') {
          const hasSelection =
            rowAns?.kind === 'dropdown-numeric' &&
            typeof rowAns.selectedIndex === 'number';
          const hasRaw =
            rowAns?.kind === 'dropdown-numeric' &&
            parseStrictNumeric(rowAns.raw).state !== 'empty';
          if (hasSelection || hasRaw) anyInput = true;
          if (!hasSelection || !hasRaw) allComplete = false;
        } else {
          const raw =
            rowAns &&
            (rowAns.kind === 'numeric' ||
              rowAns.kind === 'subtotal' ||
              rowAns.kind === 'total')
              ? rowAns.raw
              : '';
          const hasRaw = parseStrictNumeric(raw).state !== 'empty';
          if (hasRaw) anyInput = true;
          else allComplete = false;
        }
      }

      return { complete: allComplete, partial: !allComplete && anyInput };
    }
  }
}

export function isQuestionAnswered(
  question: AttemptQuestion,
  answer: AnswerValue | undefined,
): boolean {
  return getQuestionCompletion(question, answer).complete;
}

export function isQuestionPartiallyAnswered(
  question: AttemptQuestion,
  answer: AnswerValue | undefined,
): boolean {
  return getQuestionCompletion(question, answer).partial;
}

export function hasAnyQuestionAnswer(
  question: AttemptQuestion,
  answer: AnswerValue | undefined,
): boolean {
  const { complete, partial } = getQuestionCompletion(question, answer);
  return complete || partial;
}

function resolveQuestionExhibits(
  question: NonScenarioAttemptQuestion,
  examExhibits?: Exhibit[],
  explicitExhibits?: Exhibit[],
): Exhibit[] {
  if (explicitExhibits && explicitExhibits.length > 0) {
    return explicitExhibits;
  }
  if (!examExhibits || examExhibits.length === 0) {
    return [];
  }

  const targetIds = new Set<string>();
  if (question.exhibitId) targetIds.add(question.exhibitId);
  for (const id of question.exhibitIds ?? []) {
    targetIds.add(id);
  }
  if (targetIds.size === 0) return [];

  return examExhibits.filter((ex) => targetIds.has(ex.id));
}

interface InlineSelectBlankProps {
  template: string;
  blanks: AttemptSelectBlankDef[];
  values: Record<string, number | null>;
  ariaPrefix: string;
  onChangeBlank: (blankId: string, selectedIndex: number | null) => void;
}

function InlineSelectBlank({
  template,
  blanks,
  values,
  ariaPrefix,
  onChangeBlank,
}: InlineSelectBlankProps) {
  const blankById = new Map(blanks.map((b, idx) => [b.id, { blank: b, order: idx + 1 }]));
  const segments = template.split(/(\{\{[^}]+\}\})/g);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm leading-8 text-slate-900 sm:text-[15px]">
      {segments.map((segment, idx) => {
        const match = /^\{\{([^}]+)\}\}$/.exec(segment);
        if (!match) {
          return segment ? <RichText key={idx} text={segment} /> : null;
        }
        const blankId = match[1].trim();
        const entry = blankById.get(blankId);
        if (!entry) {
          return <Fragment key={idx}>{segment}</Fragment>;
        }
        const selected = values[blankId];
        const selectValue = typeof selected === 'number' ? String(selected) : '';

        return (
          <select
            key={`${blankId}-${idx}`}
            aria-label={`${ariaPrefix} blank ${entry.order}`}
            value={selectValue}
            onChange={(e) => {
              const rawVal = e.target.value;
              onChangeBlank(blankId, rawVal === '' ? null : Number(rawVal));
            }}
            className="mx-1.5 inline-block rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm font-medium text-slate-900 shadow-2xs focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          >
            <option value="">Select…</option>
            {entry.blank.options.map((opt, optIdx) => (
              <option key={optIdx} value={String(optIdx)}>
                {opt}
              </option>
            ))}
          </select>
        );
      })}
    </div>
  );
}

interface StrictNumericInputProps {
  id?: string;
  ariaLabel: string;
  raw: string;
  unitPrefix?: string;
  unitSuffix?: string;
  onChangeRaw: (nextRaw: string) => void;
}

function StrictNumericInput({
  id,
  ariaLabel,
  raw,
  unitPrefix,
  unitSuffix,
  onChangeRaw,
}: StrictNumericInputProps) {
  const parsed = parseStrictNumeric(raw);
  const isInvalid = parsed.state === 'invalid';

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <div
          className={`flex items-center overflow-hidden rounded-lg border bg-white focus-within:ring-2 ${
            isInvalid
              ? 'border-amber-400 focus-within:border-amber-500 focus-within:ring-amber-100'
              : 'border-slate-300 focus-within:border-indigo-600 focus-within:ring-indigo-100'
          }`}
        >
          {unitPrefix && (
            <span className="border-r border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-600">
              {unitPrefix}
            </span>
          )}
          <input
            id={id}
            type="text"
            inputMode="decimal"
            aria-label={ariaLabel}
            aria-invalid={isInvalid}
            value={raw}
            onChange={(e) => onChangeRaw(e.target.value)}
            placeholder="e.g. 125000 or -5000"
            className="w-48 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums placeholder:font-sans placeholder:text-slate-400 focus:outline-none sm:w-56"
          />
          {unitSuffix && (
            <span className="border-l border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-600">
              {unitSuffix}
            </span>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Plain number, no commas; use - for negatives
      </p>

      {isInvalid && (
        <p
          role="alert"
          className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          <span>{parsed.hint}</span>
        </p>
      )}
    </div>
  );
}

export function QuestionCard({
  question,
  displayIndex,
  answer,
  isFlagged,
  onAnswerChange,
  onClearAnswer,
  onToggleFlag,
  examExhibits,
  resolvedExhibits: explicitExhibits,
}: QuestionCardProps) {
  const { complete, partial } = getQuestionCompletion(question, answer);
  const anyAnswer = complete || partial;
  const exhibits = resolveQuestionExhibits(question, examExhibits, explicitExhibits);
  const exhibitRefIds = [
    ...(question.exhibitId ? [question.exhibitId] : []),
    ...(question.exhibitIds ?? []),
  ];

  function renderSubPart(part: AttemptSubPart, partIdx: number) {
    const partsMap = answer?.kind === 'multi-part' ? answer.parts : {};
    const partAnswer = partsMap[part.id];

    const updatePart = (nextPartAnswer: SubPartAnswer) => {
      onAnswerChange(question.id, {
        kind: 'multi-part',
        parts: {
          ...partsMap,
          [part.id]: nextPartAnswer,
        },
      });
    };

    return (
      <div
        key={part.id}
        className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-slate-900">
            {part.label ? (
              <RichText text={part.label} />
            ) : (
              <span>Part {getOptionLabel(partIdx, 'lower')}</span>
            )}
          </div>
          {part.marks !== undefined && (
            <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
              {formatScore(part.marks)} {part.marks === 1 ? 'mark' : 'marks'}
            </span>
          )}
        </div>

        {part.kind === 'single-choice' && (
          <div className="mt-2.5 space-y-2.5">
            {part.prompt && (
              <div className="text-sm text-slate-800">
                <RichText text={part.prompt} />
              </div>
            )}
            <div
              role="group"
              aria-label={`Options for Question ${displayIndex} ${part.label ?? part.id}`}
              className="space-y-2"
            >
              {part.options.map((optText, optIdx) => {
                const label = getOptionLabel(optIdx);
                const isSelected =
                  partAnswer?.kind === 'single-choice' &&
                  partAnswer.selectedIndex === optIdx;
                return (
                  <button
                    key={optIdx}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      updatePart({ kind: 'single-choice', selectedIndex: optIdx })
                    }
                    className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/75 text-slate-950 ring-1 ring-indigo-600/20'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                        isSelected
                          ? 'border-indigo-700 bg-indigo-700 text-white'
                          : 'border-slate-300 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {label}
                    </span>
                    <span className="min-w-0 flex-1 text-sm leading-relaxed">
                      <span className="sr-only">Option {label}: </span>
                      <RichText text={optText} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {part.kind === 'select-blank' && (
          <div className="mt-2.5">
            <InlineSelectBlank
              template={part.template}
              blanks={part.blanks}
              values={partAnswer?.kind === 'select-blank' ? partAnswer.blanks : {}}
              ariaPrefix={`Question ${displayIndex} ${part.label ?? part.id}`}
              onChangeBlank={(blankId, selectedIndex) => {
                const currentBlanks =
                  partAnswer?.kind === 'select-blank' ? partAnswer.blanks : {};
                updatePart({
                  kind: 'select-blank',
                  blanks: {
                    ...currentBlanks,
                    [blankId]: selectedIndex,
                  },
                });
              }}
            />
          </div>
        )}

        {part.kind === 'numeric' && (
          <div className="mt-2.5 space-y-2">
            {part.prompt && (
              <div className="text-sm text-slate-800">
                <RichText text={part.prompt} />
              </div>
            )}
            <StrictNumericInput
              ariaLabel={`Question ${displayIndex} ${part.label ?? part.id}`}
              raw={partAnswer?.kind === 'numeric' ? partAnswer.raw : ''}
              unitPrefix={part.unitPrefix}
              unitSuffix={part.unitSuffix}
              onChangeRaw={(nextRaw) => updatePart({ kind: 'numeric', raw: nextRaw })}
            />
          </div>
        )}
      </div>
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
      <div className="flex flex-wrap items-center justify-between gap-2">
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
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 tabular-nums">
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

      {/* Resolved Exhibits or Reference Badge */}
      {exhibits.length > 0 ? (
        <div className="mt-4 space-y-3">
          {exhibits.map((exhibit) => (
            <div
              key={exhibit.id}
              className="space-y-2.5 rounded-lg border border-slate-200 border-l-4 border-l-indigo-500 bg-slate-50/70 p-3.5"
            >
              {exhibit.title && (
                <h3 className="text-xs font-semibold uppercase tracking-wide text-indigo-900">
                  <RichText text={exhibit.title} />
                </h3>
              )}
              {exhibit.text && (
                <div className="text-sm leading-relaxed text-slate-800">
                  <RichText text={exhibit.text} />
                </div>
              )}
              {exhibit.tables?.map((table, tblIdx) => (
                <FinancialTable key={table.id ?? tblIdx} table={table} />
              ))}
              {exhibit.notes && exhibit.notes.length > 0 && (
                <ul className="space-y-1 text-xs leading-relaxed text-slate-700">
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
      ) : (
        exhibitRefIds.length > 0 && (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-xs font-medium text-indigo-800">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exhibit ref: {exhibitRefIds.join(', ')}</span>
          </div>
        )
      )}

      {/* Question Stem */}
      <div className="mt-3.5 max-w-[70ch] text-base font-medium leading-relaxed text-slate-900">
        <RichText text={question.question} />
      </div>

      {/* Question-level Financial Tables */}
      {question.tables && question.tables.length > 0 && (
        <div className="mt-4 space-y-3">
          {question.tables.map((table, tblIdx) => (
            <FinancialTable key={table.id ?? tblIdx} table={table} />
          ))}
        </div>
      )}

      {/* Interactive Body by Kind */}
      {question.kind === 'single-choice' && (
        <div
          role="group"
          aria-label={`Options for Question ${displayIndex}`}
          className="mt-4 space-y-2.5"
        >
          {question.options.map((optionText, optIdx) => {
            const label = getOptionLabel(optIdx);
            const isSelected =
              answer?.kind === 'single-choice' && answer.selectedIndex === optIdx;
            return (
              <button
                key={optIdx}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  onAnswerChange(question.id, {
                    kind: 'single-choice',
                    selectedIndex: optIdx,
                  })
                }
                className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/75 text-slate-950 ring-1 ring-indigo-600/20'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50/80'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                    isSelected
                      ? 'border-indigo-700 bg-indigo-700 text-white'
                      : 'border-slate-300 bg-slate-50 text-slate-700'
                  }`}
                >
                  {label}
                </span>
                <span className="min-w-0 flex-1 text-sm leading-relaxed sm:text-[15px]">
                  <span className="sr-only">Option {label}: </span>
                  <RichText text={optionText} />
                </span>
              </button>
            );
          })}
        </div>
      )}

      {question.kind === 'multiple-response' && (() => {
        const selectedIndices =
          answer?.kind === 'multiple-response' ? answer.selectedIndices : [];
        const limitReached = selectedIndices.length >= question.requiredSelections;

        return (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                Select {question.requiredSelections}
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                {selectedIndices.length} of {question.requiredSelections} selected
              </span>
            </div>

            <div
              role="group"
              aria-label={`Multiple response options for Question ${displayIndex}`}
              className="space-y-2.5"
            >
              {question.options.map((optionText, optIdx) => {
                const label = getOptionLabel(optIdx);
                const isChecked = selectedIndices.includes(optIdx);
                const isDisabled = !isChecked && limitReached;

                return (
                  <label
                    key={optIdx}
                    className={`flex items-start gap-3 rounded-lg border px-3.5 py-3 transition-colors ${
                      isChecked
                        ? 'cursor-pointer border-indigo-600 bg-indigo-50/75 text-slate-950 ring-1 ring-indigo-600/20'
                        : isDisabled
                          ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 opacity-65'
                          : 'cursor-pointer border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50/80'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={isDisabled}
                      onChange={() => {
                        const next = isChecked
                          ? selectedIndices.filter((idx) => idx !== optIdx)
                          : [...selectedIndices, optIdx].sort((a, b) => a - b);
                        onAnswerChange(question.id, {
                          kind: 'multiple-response',
                          selectedIndices: next,
                        });
                      }}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600 disabled:cursor-not-allowed"
                    />
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold ${
                        isChecked
                          ? 'border-indigo-700 bg-indigo-700 text-white'
                          : 'border-slate-300 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {label}
                    </span>
                    <span className="min-w-0 flex-1 text-sm leading-relaxed sm:text-[15px]">
                      <span className="sr-only">Option {label}: </span>
                      <RichText text={optionText} />
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      })()}

      {question.kind === 'select-blank' && (
        <div className="mt-4">
          <InlineSelectBlank
            template={question.template}
            blanks={question.blanks}
            values={answer?.kind === 'select-blank' ? answer.blanks : {}}
            ariaPrefix={`Question ${displayIndex}`}
            onChangeBlank={(blankId, selectedIndex) => {
              const currentBlanks =
                answer?.kind === 'select-blank' ? answer.blanks : {};
              onAnswerChange(question.id, {
                kind: 'select-blank',
                blanks: {
                  ...currentBlanks,
                  [blankId]: selectedIndex,
                },
              });
            }}
          />
        </div>
      )}

      {question.kind === 'numeric' && (
        <div className="mt-4 space-y-2">
          {question.label && (
            <div className="text-sm font-medium text-slate-800">
              <RichText text={question.label} />
            </div>
          )}
          <StrictNumericInput
            ariaLabel={question.label ?? `Numeric answer for Question ${displayIndex}`}
            raw={answer?.kind === 'numeric' ? answer.raw : ''}
            unitPrefix={question.unitPrefix}
            unitSuffix={question.unitSuffix}
            onChangeRaw={(nextRaw) =>
              onAnswerChange(question.id, { kind: 'numeric', raw: nextRaw })
            }
          />
        </div>
      )}

      {question.kind === 'multi-part' && (
        <div className="mt-4 space-y-3">
          {question.parts.map((part, partIdx) => renderSubPart(part, partIdx))}
        </div>
      )}

      {/* Answer Status & Clear Footer */}
      {anyAnswer && (
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          {complete ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Answered
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700">
              <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
              Partially answered
            </span>
          )}

          <button
            type="button"
            onClick={() => onClearAnswer(question.id)}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Selection
          </button>
        </div>
      )}
    </article>
  );
}
