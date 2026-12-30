const SUBJECT_BADGE_STYLES: Record<string, string> = {
  Accounting: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Business, Technology & Finance': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Business & Finance': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Information Technology': 'bg-sky-50 text-sky-800 border-sky-200',
  Assurance: 'bg-violet-50 text-violet-800 border-violet-200',
  Law: 'bg-amber-50 text-amber-800 border-amber-200',
  'Management Information': 'bg-teal-50 text-teal-800 border-teal-200',
  'Principles of Taxation': 'bg-rose-50 text-rose-800 border-rose-200',
};

const FALLBACK_SUBJECT_BADGE = 'bg-slate-100 text-slate-700 border-slate-200';

export function getSubjectBadgeClass(subject: string): string {
  return SUBJECT_BADGE_STYLES[subject] ?? FALLBACK_SUBJECT_BADGE;
}

export function getPrimarySubject(exam: {
  subject?: string;
  questions: readonly { subject?: string }[];
}): string {
  const direct = exam.subject?.trim();
  if (direct) return direct;

  const counts = new Map<string, number>();
  for (const question of exam.questions) {
    const subj = question.subject?.trim();
    if (subj) {
      counts.set(subj, (counts.get(subj) ?? 0) + 1);
    }
  }

  let topSubject: string | undefined;
  let topCount = -1;
  for (const [subj, count] of counts.entries()) {
    if (count > topCount) {
      topSubject = subj;
      topCount = count;
    }
  }

  return topSubject ?? 'General';
}
