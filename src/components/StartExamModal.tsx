import { useEffect, useId, useMemo, useState } from 'react';
import { Info, Play, User } from 'lucide-react';
import type { Exam, ExamOverrides } from '../domain/types';
import {
  loadSavedStudentName,
  normalizeStudentName,
  saveStudentName,
} from '../storage/leaderboard';
import { formatScore, getSubjectCounts } from '../utils/format';
import { getSubjectBadgeClass } from '../utils/subjects';
import { ModalDialog } from './ModalDialog';

export interface StagedExamState {
  exam: Exam;
  examSlug?: string;
  overrides: ExamOverrides;
  isRetryAttempt?: boolean;
}

export interface StartExamMeta {
  examSlug?: string;
  studentName?: string;
}

export interface StartExamModalProps {
  stagedExam: StagedExamState | null;
  saveWarning?: string | null;
  onClose: () => void;
  onStartExam: (
    exam: Exam,
    overrides: ExamOverrides,
    isRetryAttempt?: boolean,
    meta?: StartExamMeta,
  ) => void;
}

export function StartExamModal({
  stagedExam,
  saveWarning,
  onClose,
  onStartExam,
}: StartExamModalProps) {
  const [nameInput, setNameInput] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [durationInput, setDurationInput] = useState('');

  const nameInputId = useId();
  const durationInputId = useId();
  const formId = useId();

  useEffect(() => {
    if (stagedExam) {
      setNameInput(loadSavedStudentName());
      setNameTouched(false);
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

  const normalizedName = normalizeStudentName(nameInput);
  const isNameValid = normalizedName.length > 0;

  const parsedDuration = Number(durationInput);
  const isDurationValid =
    durationInput.trim() !== '' &&
    Number.isFinite(parsedDuration) &&
    Number.isInteger(parsedDuration) &&
    parsedDuration >= 1;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNameTouched(true);
    if (!stagedExam || !isDurationValid || !isNameValid) return;

    saveStudentName(normalizedName);
    onStartExam(
      stagedExam.exam,
      {
        ...stagedExam.overrides,
        durationMinutes: parsedDuration,
      },
      stagedExam.isRetryAttempt,
      {
        examSlug: stagedExam.examSlug,
        studentName: normalizedName,
      },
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
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form={formId}
            disabled={!isDurationValid || !isNameValid}
            className="icab-btn-dynamic icab-glass-blue inline-flex items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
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
            {stagedExam.isRetryAttempt && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Retry: Wrong, Partial &amp; Unanswered
                </span>
              </div>
            )}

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
            className="grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2"
          >
            <div>
              <label
                htmlFor={nameInputId}
                className="flex items-center gap-1.5 text-sm font-medium text-slate-800"
              >
                <User className="h-3.5 w-3.5 text-[#00629E]" aria-hidden="true" />
                <span>
                  Your Name <span className="text-[#9E0B0F]">*</span>
                </span>
              </label>
              <input
                id={nameInputId}
                type="text"
                required
                maxLength={40}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onBlur={() => setNameTouched(true)}
                placeholder="e.g. Sifat Ahmed"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0f6cbf] focus:outline-none focus:ring-2 focus:ring-[#0f6cbf]/20"
              />
              {!isNameValid && nameTouched ? (
                <p className="mt-1 text-xs text-rose-600">
                  Enter your name to begin (used for 33%+ Leaderboard ranking).
                </p>
              ) : (
                <p className="mt-1 text-xs text-slate-500">
                  Auto-updates the course Leaderboard when you score 33%+.
                </p>
              )}
            </div>

            <div>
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
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#0f6cbf] focus:outline-none focus:ring-2 focus:ring-[#0f6cbf]/20"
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
