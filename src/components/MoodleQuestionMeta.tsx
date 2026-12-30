import { memo } from 'react';
import { Flag } from 'lucide-react';

export type MoodleQuestionStatus = 'answered' | 'partial' | 'unanswered';

export interface MoodleQuestionMetaProps {
  questionId: number;
  displayIndex: number;
  section?: string;
  marks: number;
  status: MoodleQuestionStatus;
  isFlagged: boolean;
  onToggleFlag: (questionId: number) => void;
  layout?: 'sidebar' | 'bar';
}

export function getMoodleQuestionStatusLabel(status: MoodleQuestionStatus): string {
  switch (status) {
    case 'answered':
      return 'Answer saved';
    case 'partial':
      return 'Incomplete answer';
    case 'unanswered':
    default:
      return 'Not yet answered';
  }
}

export const MoodleQuestionMeta = memo(function MoodleQuestionMeta({
  questionId,
  displayIndex,
  section,
  marks,
  status,
  isFlagged,
  onToggleFlag,
  layout = 'sidebar',
}: MoodleQuestionMetaProps) {
  const sectionLabel = section?.trim();
  const statusLabel = getMoodleQuestionStatusLabel(status);

  const flagButton = (
    <button
      type="button"
      aria-pressed={isFlagged}
      onClick={() => onToggleFlag(questionId)}
      className={`inline-flex items-center gap-1.5 text-left text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf] ${
        isFlagged
          ? 'rounded-full border border-[#c9302c]/40 bg-[#fff0f0] px-2.5 py-0.5 font-semibold text-[#9E0B0F] hover:bg-[#ffe4e4]'
          : 'font-medium text-[#0f6cbf] hover:underline'
      }`}
    >
      <Flag
        className={`h-3.5 w-3.5 shrink-0 ${
          isFlagged ? 'fill-[#c9302c] text-[#c9302c]' : 'text-[#6c757d]'
        }`}
        aria-hidden="true"
      />
      <span>{isFlagged ? 'Remove flag' : 'Flag question'}</span>
    </button>
  );

  if (layout === 'bar') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[3px] border border-[#dee2e6] bg-[#f8f9fa] px-3.5 py-2 text-[13px] text-[#212529]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            Question <strong className="font-bold tabular-nums">{displayIndex}</strong>
            {questionId !== displayIndex && (
              <span className="ml-1 text-[11px] text-[#6c757d] tabular-nums">
                (Orig. #{questionId})
              </span>
            )}
          </span>
          {sectionLabel && (
            <span className="inline-flex items-center rounded-full border border-[#b8d4e0] bg-[#edf6fc] px-2 py-0.5 text-[11px] font-medium text-[#004F81]">
              {sectionLabel}
            </span>
          )}
          <span aria-hidden="true" className="text-[#adb5bd]">
            ·
          </span>
          <span
            className={
              status === 'answered'
                ? 'font-medium text-[#155724]'
                : status === 'partial'
                  ? 'font-medium text-[#856404]'
                  : 'text-[#495057]'
            }
          >
            {statusLabel}
          </span>
          <span aria-hidden="true" className="text-[#adb5bd]">
            ·
          </span>
          <span className="text-[#495057] tabular-nums">
            Marked out of {marks.toFixed(2)}
          </span>
        </div>

        <div>{flagButton}</div>
      </div>
    );
  }

  return (
    <div className="flex w-full shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-[3px] border border-[#dee2e6] bg-[#f8f9fa] px-3 py-2.5 text-[12px] leading-snug text-[#212529] md:block md:w-[124px] md:p-2.5">
      <div className="flex flex-wrap items-baseline gap-x-1 md:block">
        <span>Question </span>
        <strong className="text-[15px] font-bold tabular-nums">{displayIndex}</strong>
        {questionId !== displayIndex && (
          <div className="text-[11px] text-[#6c757d] tabular-nums">
            (Orig. #{questionId})
          </div>
        )}
        {sectionLabel && (
          <div className="mt-1 inline-flex items-center rounded-full border border-[#b8d4e0] bg-[#edf6fc] px-2 py-0.5 text-[10px] font-medium leading-tight text-[#004F81] md:block md:w-fit">
            {sectionLabel}
          </div>
        )}
      </div>

      <div
        className={`md:mt-2 text-[12px] ${
          status === 'answered'
            ? 'font-medium text-[#155724]'
            : status === 'partial'
              ? 'font-medium text-[#856404]'
              : 'text-[#212529]'
        }`}
      >
        {statusLabel}
      </div>

      <div className="md:mt-2 text-[12px] text-[#212529] tabular-nums">
        Marked out of {marks.toFixed(2)}
      </div>

      <div className="md:mt-2.5">{flagButton}</div>
    </div>
  );
});
