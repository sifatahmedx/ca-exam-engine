import { useEffect, useId, useMemo, useState } from 'react';
import { AlertTriangle, Info, Play } from 'lucide-react';
import type { Exam, ExamOverrides } from '../domain/types';
import { formatScore, getSubjectCounts } from '../utils/format';
import { getSubjectBadgeClass } from '../utils/subjects';
import { ModalDialog } from './ModalDialog';

export interface StagedExamState {
  exam: Exam;
  overrides: ExamOverrides;
  isRetryAttempt?: boolean;
}

export interface StartExamModalProps {
  stagedExam: StagedExamState | null;
  saveWarning?: string | null;
  onClose: () => void;
  onStartExam: (exam: Exam, overrides: ExamOverrides, isRetryAttempt?: boolean) => void;
}

export function StartExamModal({
  stagedExam,
  saveWarning,
  onClose,
  onStartExam,
}: StartExamModalProps) {
  const [durationInput, setDurationInput] = useState('');

  const durationInputId = useId();
  const formId = useId();

  useEffect(() => {
    if (stagedExam) {
      setDurationInput(String(stagedExam.overrides.durationMinutes));
    }
  }, [stagedExam]);

  const subjectBreakdown = useMemo(
    () => (stagedExam ? getSubjectCounts(stagedExam.exam.questions) : []),
    [stagedExam],
  );

  const sectionBreakdown = useMemo(() => {
    if (!stagedExam) return [];
    const counts = new Map<string, { count: number; marks: number }>();
    for (const q of stagedExam.exam.questions) {
      const section = q.section?.trim();
      if (!section) continue;
      const prev = counts.get(section) ?? { count: 0, marks: 0 };
      counts.set(section, { count: prev.count + 1, marks: prev.marks + q.marks });
    }
    return Array.from(counts.entries()).map(([section, info]) => ({
      section,
      count: info.count,
      marks: info.marks,
    }));
  }, [stagedExam]);

  const totalMarks = useMemo(
    () =>
      stagedExam
        ? stagedExam.exam.questions.reduce((sum, q) => sum + q.marks, 0)
        : 0,
    [stagedExam],
  );

  const passPercentage = stagedExam
    ? (stagedExam.overrides.passPercentage ?? stagedExam.exam.passPercentage ?? 50)
    : 50;

  const parsedDuration = Number(durationInput);
  const isDurationValid =
    durationInput.trim() !== '' &&
    Number.isFinite(parsedDuration) &&
    Number.isInteger(parsedDuration) &&
    parsedDuration >= 1;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stagedExam || !isDurationValid) return;
    onStartExam(
      stagedExam.exam,
      {
        ...stagedExam.overrides,
        durationMinutes: parsedDuration,
      },
      stagedExam.isRetryAttempt,
    );
  }

  return (
    <ModalDialog
      open={stagedExam !== null}
      onClose={onClose}
      title={stagedExam?.isRetryAttempt ? 'Start Retry Attempt' : 'Start Exam'}
      maxWidthClass="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Cancel
          </button>
          <button
            type="submit"
            form={formId}
            disabled={!isDurationValid}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-700 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-800 disabled:cursor-not-allowed disabled:bg-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            Start Exam
          </button>
        </>
      }
    >
      {stagedExam && (
        <div className="space-y-4">
          {saveWarning && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>{saveWarning}</span>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {stagedExam.isRetryAttempt && (
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Retry: Wrong, Partial &amp; Unanswered
                </span>
              )}
              {stagedExam.exam.keyStatus === 'unofficial-ai' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  Unofficial AI Key
                </span>
              )}
            </div>

            <h3 className="text-lg font-bold leading-snug text-slate-900">
              {stagedExam.exam.examTitle}
            </h3>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600 tabular-nums">
              <span>
                <strong className="font-semibold text-slate-900">
                  {stagedExam.exam.questions.length}
                </strong>{' '}
                {stagedExam.exam.questions.length === 1 ? 'Question' : 'Questions'}
              </span>
              <span>
                <strong className="font-semibold text-slate-900">
                  {formatScore(totalMarks)}
                </strong>{' '}
                Total Marks
              </span>
              <span>
                Pass:{' '}
                <strong className="font-semibold text-slate-900">
                  {formatScore(passPercentage)}%
                </strong>
              </span>
            </div>
          </div>

          {stagedExam.exam.keyStatus === 'unofficial-ai' && (
            <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-900">
              Answer keys for this paper are AI-generated and unofficial. Review your
              worked solutions against ICAB study materials after submission.
            </p>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {subjectBreakdown.map(({ subject, count }) => (
                <span
                  key={subject}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tabular-nums ${getSubjectBadgeClass(subject)}`}
                >
                  <span>{subject}</span>
                  <span className="font-semibold">{count}</span>
                </span>
              ))}
            </div>

            {sectionBreakdown.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {sectionBreakdown.map(({ section, count, marks }) => (
                  <span
                    key={section}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 tabular-nums"
                  >
                    <span>{section}</span>
                    <span className="text-slate-500">
                      ({count}Q · {formatScore(marks)}m)
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <form
            id={formId}
            onSubmit={handleSubmit}
            className="border-t border-slate-200 pt-4"
          >
            <div className="max-w-xs">
              <label
                htmlFor={durationInputId}
                className="block text-sm font-medium text-slate-800"
              >
                Duration (minutes)
              </label>
              <input
                id={durationInputId}
                type="number"
                min={1}
                step={1}
                value={durationInput}
                onChange={(e) => setDurationInput(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              {!isDurationValid ? (
                <p className="mt-1 text-xs text-rose-600">
                  Enter a whole number of minutes (at least 1).
                </p>
              ) : (
                <p className="mt-1 text-xs text-slate-500">
                  Sets the wall-clock Deadline for this Attempt.
                </p>
              )}
            </div>
          </form>
        </div>
      )}
    </ModalDialog>
  );
}
