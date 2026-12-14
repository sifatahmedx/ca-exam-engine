import { Fragment } from 'react';
import { AlertTriangle, FileText } from 'lucide-react';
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
import { FinancialTable } from './FinancialTable';
import { MoodleQuestionMeta, type MoodleQuestionStatus } from './MoodleQuestionMeta';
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

export function getQuestionStatus(
  question: AttemptQuestion,
  answer: AnswerValue | undefined,
): MoodleQuestionStatus {
  const { complete, partial } = getQuestionCompletion(question, answer);
  if (complete) return 'answered';
  if (partial) return 'partial';
  return 'unanswered';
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
    <div className="rounded-[2px] border border-[#ced4da] bg-white px-4 py-3 text-[14.5px] leading-8 text-[#212529]">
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
            className="mx-1.5 inline-block rounded-[3px] border border-[#adb5bd] bg-white px-2.5 py-1 text-sm text-[#212529] focus:border-[#0f6cbf] focus:outline-none focus:ring-2 focus:ring-[#0f6cbf]/20"
          >
            <option value="">Choose...</option>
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
          className={`flex items-center overflow-hidden rounded-[3px] border bg-white focus-within:ring-2 ${
            isInvalid
              ? 'border-amber-500 focus-within:border-amber-600 focus-within:ring-amber-100'
              : 'border-[#8f959e] focus-within:border-[#0f6cbf] focus-within:ring-[#0f6cbf]/20'
          }`}
        >
          {unitPrefix && (
            <span className="border-r border-[#dee2e6] bg-[#f8f9fa] px-2.5 py-1.5 text-xs font-medium text-[#495057]">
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
            className="w-48 px-2.5 py-1.5 font-mono text-sm text-[#212529] tabular-nums placeholder:font-sans placeholder:text-[#868e96] focus:outline-none sm:w-56"
          />
          {unitSuffix && (
            <span className="border-l border-[#dee2e6] bg-[#f8f9fa] px-2.5 py-1.5 text-xs font-medium text-[#495057]">
              {unitSuffix}
            </span>
          )}
        </div>
      </div>

      <p className="text-xs text-[#495057]">
        Plain number, no commas; use - for negatives
      </p>

      {isInvalid && (
        <p
          role="alert"
          className="inline-flex items-center gap-1.5 rounded-[3px] border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900"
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
  const status = getQuestionStatus(question, answer);
  const anyAnswer = status !== 'unanswered';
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
        className="rounded-[2px] border border-[#ced4da] bg-white p-3.5 sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-[#212529]">
            {part.label ? (
              <RichText text={part.label} />
            ) : (
              <span>Part {getOptionLabel(partIdx, 'lower')}</span>
            )}
          </div>
          {part.marks !== undefined && (
            <span className="rounded-[2px] border border-[#dee2e6] bg-[#f8f9fa] px-2 py-0.5 text-[11px] font-medium text-[#495057] tabular-nums">
              {formatScore(part.marks)} {part.marks === 1 ? 'mark' : 'marks'}
            </span>
          )}
        </div>

        {part.kind === 'single-choice' && (
          <div className="mt-2.5 space-y-2.5">
            {part.prompt && (
              <div className="text-sm text-[#212529]">
                <RichText text={part.prompt} />
              </div>
            )}
            <div
              role="radiogroup"
              aria-label={`Options for Question ${displayIndex} ${part.label ?? part.id}`}
              className="space-y-2"
            >
              {part.options.map((optText, optIdx) => {
                const label = getOptionLabel(optIdx, 'lower');
                const isSelected =
                  partAnswer?.kind === 'single-choice' &&
                  partAnswer.selectedIndex === optIdx;
                return (
                  <label
                    key={optIdx}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-[4px] border px-3.5 py-2.5 text-[14px] leading-relaxed transition-colors shadow-[0_1px_1px_rgba(0,0,0,0.03)] ${
                      isSelected
                        ? 'border-[#0f6cbf] bg-[#edf6fc] text-[#111827] ring-1 ring-[#0f6cbf]/25'
                        : 'border-[#cbd5e1] bg-white text-[#212529] hover:border-[#0f6cbf]/60 hover:bg-[#f8fcfe]'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`question-${question.id}-${part.id}`}
                      checked={isSelected}
                      onChange={() =>
                        updatePart({ kind: 'single-choice', selectedIndex: optIdx })
                      }
                      className="mt-1 h-3.5 w-3.5 shrink-0 accent-[#0f6cbf]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="mr-1.5 font-medium">{label}.</span>
                      <RichText text={optText} />
                    </span>
                  </label>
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
              <div className="text-sm text-[#212529]">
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
      className="scroll-mt-24 flex flex-col gap-3 md:flex-row md:items-start"
    >
      {/* Moodle Left Question Info Box */}
      <MoodleQuestionMeta
        questionId={question.id}
        displayIndex={displayIndex}
        section={question.section}
        marks={question.marks}
        status={status}
        isFlagged={isFlagged}
        onToggleFlag={onToggleFlag}
        layout="sidebar"
      />

      {/* Moodle Ice-Blue Question Body */}
      <div className="exam-reading-font min-w-0 flex-1 rounded-[3px] border border-[#cfe3e8] bg-[#e7f3f5] p-4 text-[#212529] sm:p-5">
        {/* Resolved Exhibits or Reference Badge */}
        {exhibits.length > 0 ? (
          <div className="mb-4 space-y-3">
            {exhibits.map((exhibit) => (
              <div
                key={exhibit.id}
                className="space-y-2.5 rounded-[2px] border border-[#ced4da] bg-white p-3.5"
              >
                {exhibit.title && (
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#212529]">
                    <RichText text={exhibit.title} />
                  </h3>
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
                  <ul className="space-y-1 text-xs leading-relaxed text-[#495057]">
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
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-[2px] border border-[#ced4da] bg-white px-2.5 py-1 text-xs font-medium text-[#212529]">
              <FileText className="h-3.5 w-3.5 text-[#0f6cbf]" aria-hidden="true" />
              <span>Exhibit ref: {exhibitRefIds.join(', ')}</span>
            </div>
          )
        )}

        {/* Question Stem */}
        <div className="max-w-[74ch] text-[14.5px] font-normal leading-[1.6] text-[#212529]">
          <RichText text={question.question} />
        </div>

        {/* Question-level Financial Tables */}
        {question.tables && question.tables.length > 0 && (
          <div className="mt-4 space-y-3 rounded-[2px] border border-[#ced4da] bg-white p-2.5">
            {question.tables.map((table, tblIdx) => (
              <FinancialTable key={table.id ?? tblIdx} table={table} />
            ))}
          </div>
        )}

        {/* Interactive Body by Kind */}
        {question.kind === 'single-choice' && (
          <div
            role="radiogroup"
            aria-label={`Options for Question ${displayIndex}`}
            className="mt-4 space-y-2"
          >
            {question.options.map((optionText, optIdx) => {
              const label = getOptionLabel(optIdx, 'lower');
              const isSelected =
                answer?.kind === 'single-choice' && answer.selectedIndex === optIdx;
              return (
                <label
                  key={optIdx}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-[4px] border px-3.5 py-2.5 text-[14.5px] leading-relaxed transition-colors shadow-[0_1px_1px_rgba(0,0,0,0.03)] ${
                    isSelected
                      ? 'border-[#0f6cbf] bg-[#edf6fc] text-[#111827] ring-1 ring-[#0f6cbf]/25'
                      : 'border-[#cbd5e1] bg-white text-[#212529] hover:border-[#0f6cbf]/60 hover:bg-[#f8fcfe]'
                  }`}
                >
                  <input
                    type="radio"
                    name={`question-${question.id}`}
                    checked={isSelected}
                    onChange={() =>
                      onAnswerChange(question.id, {
                        kind: 'single-choice',
                        selectedIndex: optIdx,
                      })
                    }
                    className="mt-1.5 h-3.5 w-3.5 shrink-0 accent-[#0f6cbf]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="mr-1.5 font-medium">{label}.</span>
                    <RichText text={optionText} />
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {question.kind === 'multiple-response' && (() => {
          const selectedIndices =
            answer?.kind === 'multiple-response' ? answer.selectedIndices : [];
          const limitReached = selectedIndices.length >= question.requiredSelections;

          return (
            <div className="mt-4 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#495057]">
                <span className="rounded-[2px] border border-[#b8d4e0] bg-white px-2 py-0.5 font-semibold text-[#0f6cbf]">
                  Select {question.requiredSelections}
                </span>
                <span className="tabular-nums">
                  {selectedIndices.length} of {question.requiredSelections} selected
                </span>
              </div>

              <div
                role="group"
                aria-label={`Multiple response options for Question ${displayIndex}`}
                className="space-y-2"
              >
                {question.options.map((optionText, optIdx) => {
                  const label = getOptionLabel(optIdx, 'lower');
                  const isChecked = selectedIndices.includes(optIdx);
                  const isDisabled = !isChecked && limitReached;

                  return (
                    <label
                      key={optIdx}
                      className={`flex items-start gap-2.5 rounded-[4px] border px-3.5 py-2.5 text-[14.5px] leading-relaxed transition-colors shadow-[0_1px_1px_rgba(0,0,0,0.03)] ${
                        isChecked
                          ? 'cursor-pointer border-[#0f6cbf] bg-[#edf6fc] text-[#111827] ring-1 ring-[#0f6cbf]/25'
                          : isDisabled
                            ? 'cursor-not-allowed border-[#e2e8f0] bg-white/60 text-[#6c757d] opacity-65'
                            : 'cursor-pointer border-[#cbd5e1] bg-white text-[#212529] hover:border-[#0f6cbf]/60 hover:bg-[#f8fcfe]'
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
                        className="mt-1.5 h-3.5 w-3.5 shrink-0 accent-[#0f6cbf] disabled:cursor-not-allowed"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="mr-1.5 font-medium">{label}.</span>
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
              <div className="text-sm font-medium text-[#212529]">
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

        {/* Moodle Clear Choice Link */}
        {anyAnswer && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => onClearAnswer(question.id)}
              className="text-[13px] text-[#0f6cbf] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
            >
              Clear my choice
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
