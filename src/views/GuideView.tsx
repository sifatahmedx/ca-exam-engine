import {
  GUIDE_FAQS,
  GUIDE_FEATURES,
  GUIDE_SUBJECTS,
  getSubjectGuideBySlug,
  type GuideSubjectSlug,
} from '../data/guideData';

export interface GuideViewProps {
  selectedSubjectSlug: GuideSubjectSlug | null;
  onSelectSubject: (slug: GuideSubjectSlug) => void;
  onBackToOverview: () => void;
  onLaunchExams: (subjectFilter?: string) => void;
}

const SECTION_CARD_CLASS =
  'relative overflow-hidden rounded-[8px] border border-[#d7dfe7] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_2px_6px_rgba(15,23,42,0.02)] transition-[border-color,box-shadow] duration-200 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-[#9E0B0F] before:content-[""] hover:border-[#b9c7d6] hover:shadow-[0_10px_22px_-12px_rgba(0,62,102,0.2),0_4px_10px_-4px_rgba(158,11,15,0.07)] hover:before:bg-[linear-gradient(90deg,#9E0B0F_0%,#c61a20_45%,#00629e_100%)] focus-within:border-[#b9c7d6] focus-within:before:bg-[linear-gradient(90deg,#9E0B0F_0%,#c61a20_45%,#00629e_100%)] motion-reduce:transition-none sm:p-6';

const SUBJECT_PILL_CLASS =
  'icab-btn-dynamic icab-glass-blue group inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold leading-snug text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_2px_7px_rgba(0,68,114,0.2)] [text-shadow:0_1px_1px_rgba(0,32,58,0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629e]';

const PRIMARY_CTA_CLASS =
  'icab-btn-dynamic icab-glass-red inline-flex w-full items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold leading-snug text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827] sm:w-auto';

const SECONDARY_CTA_CLASS =
  'inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#d0dae4] bg-white px-5 py-2.5 text-sm font-semibold leading-snug text-[#111827] shadow-[0_2px_6px_rgba(15,23,42,0.05)] transition-[background-color,border-color,box-shadow] duration-150 hover:border-[#9E0B0F]/40 hover:bg-[#f8fafc] hover:shadow-[0_4px_12px_rgba(15,23,42,0.1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827] motion-reduce:transition-none sm:w-auto';

const PRIORITY_BADGE_CLASSES = {
  high: 'border-[#9E0B0F]/35 bg-[#9E0B0F]/10 text-[#111827]',
  medium: 'border-slate-900/20 bg-slate-900/[0.06] text-[#111827]',
  focus: 'border-[#d0dae4] bg-[#f8fafc] text-[#111827]',
} as const;

const BREADCRUMB_BUTTON_CLASS =
  'font-semibold text-[#111827] underline-offset-4 transition-colors duration-150 hover:text-[#9E0B0F] hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629e]';

function scrollToFaq() {
  const target = document.getElementById('guide-faq');
  if (!target) return;
  const reducedMotion = Boolean(
    typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export function GuideView({
  selectedSubjectSlug,
  onSelectSubject,
  onBackToOverview,
  onLaunchExams,
}: GuideViewProps) {
  const subject = getSubjectGuideBySlug(selectedSubjectSlug);

  if (!subject) {
    return (
      <div className="space-y-6">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-[13.5px] text-[#212529]"
        >
          <button
            type="button"
            onClick={() => onLaunchExams()}
            className={BREADCRUMB_BUTTON_CLASS}
          >
            CA Exam Engine
          </button>
          <span aria-hidden="true" className="text-[#64748b]">
            ›
          </span>
          <span aria-current="page" className="font-medium text-[#111827]">
            Guide &amp; FAQ
          </span>
        </nav>

        <article className="overflow-hidden rounded-[8px] border border-[#d7dfe7] bg-white shadow-[0_2px_10px_rgba(15,23,42,0.05)]">
          <div className="icab-red-banner flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-white">
            <span className="text-base font-semibold tracking-tight text-white sm:text-[17px]">
              Guide &amp; FAQ
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
              <span className="rounded-[4px] border border-white/20 bg-black/20 px-2.5 py-1 font-medium text-white">
                {GUIDE_SUBJECTS.length}{' '}
                {GUIDE_SUBJECTS.length === 1 ? 'Subject' : 'Subjects'}
              </span>
              <span className="rounded-[4px] border border-white/20 bg-black/20 px-2.5 py-1 font-medium text-white">
                {GUIDE_FAQS.length} {GUIDE_FAQS.length === 1 ? 'FAQ' : 'FAQs'}
              </span>
            </div>
          </div>
          <div className="p-5 sm:p-6">
            <h1 className="text-[22px] font-bold leading-snug tracking-tight text-[#111827] sm:text-[26px]">
              CA Online Exam Bangladesh Guide &amp; FAQ
            </h1>
            <p className="mt-2.5 text-[15px] leading-relaxed text-[#111827]">
              <strong className="font-semibold text-black">CA Exam Engine</strong> is a free,
              browser-based CBT Mock platform built for Chartered Accountancy (ICAB Certificate
              Level) students in Bangladesh. Practice timed exams across all seven subjects with
              instant answer review, built-in dictionary lookup, live 7-course leaderboards, and
              custom exam uploads.
            </p>
            <div className="mt-5 flex flex-col items-stretch gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => onLaunchExams()}
                className={PRIMARY_CTA_CLASS}
              >
                <span>Launch Mock Exam on CA Exam Engine</span>
                <span aria-hidden="true">→</span>
              </button>
              <button
                type="button"
                onClick={scrollToFaq}
                className={SECONDARY_CTA_CLASS}
              >
                <span>Jump to FAQ</span>
                <span aria-hidden="true">↓</span>
              </button>
            </div>
          </div>
        </article>

        <section className={SECTION_CARD_CLASS} aria-labelledby="guide-subjects-heading">
          <h2
            id="guide-subjects-heading"
            className="mb-4 text-xl font-bold leading-snug text-[#111827]"
          >
            All 7 ICAB Certificate Level Subjects
          </h2>

          {/* Desktop & Tablet Table */}
          <div className="hidden overflow-x-auto rounded-[8px] border border-[#d7dfe7] bg-white md:block">
            <table className="w-full border-collapse text-left text-[14.5px]">
              <thead>
                <tr className="border-b border-[#d7dfe7] bg-[#f1f5f9] text-[#111827]">
                  <th scope="col" className="whitespace-nowrap px-3.5 py-3 font-semibold">
                    Subject
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3.5 py-3 font-semibold">
                    Marks
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3.5 py-3 font-semibold">
                    Default Time
                  </th>
                  <th scope="col" className="px-3.5 py-3 font-semibold">
                    Practice Format
                  </th>
                </tr>
              </thead>
              <tbody>
                {GUIDE_SUBJECTS.map((item) => (
                  <tr
                    key={item.slug}
                    className="border-b border-[#d7dfe7] transition-colors duration-150 last:border-b-0 hover:bg-[#f8fafc]"
                  >
                    <td className="px-3.5 py-3 align-middle">
                      <button
                        type="button"
                        onClick={() => onSelectSubject(item.slug)}
                        className={SUBJECT_PILL_CLASS}
                      >
                        <span>{item.name}</span>
                        <span
                          aria-hidden="true"
                          className="inline-block text-[0.9em] opacity-95 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                        >
                          →
                        </span>
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 align-middle tabular-nums text-[#111827]">
                      {item.marksLabel}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 align-middle tabular-nums text-[#111827]">
                      {item.durationLabel}
                    </td>
                    <td className="px-3.5 py-3 align-middle leading-relaxed text-[#111827]">
                      {item.tablePracticeFormat}
                      {item.tablePracticeBoldNote ? (
                        <>
                          {' '}
                          <strong className="font-semibold text-black">
                            {item.tablePracticeBoldNote}
                          </strong>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="grid gap-3 md:hidden">
            {GUIDE_SUBJECTS.map((item) => (
              <div
                key={item.slug}
                className="min-w-0 rounded-[8px] border border-[#d0dae4] bg-white p-4 shadow-[0_2px_6px_rgba(15,23,42,0.04)]"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectSubject(item.slug)}
                    className={`${SUBJECT_PILL_CLASS} max-w-full whitespace-normal text-left`}
                  >
                    <span className="break-words">{item.name}</span>
                    <span
                      aria-hidden="true"
                      className="inline-block shrink-0 text-[0.9em] opacity-95 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                    >
                      →
                    </span>
                  </button>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-3 tabular-nums">
                  <div className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#212529]">
                      Marks
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-[#111827]">
                      {item.marksLabel}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#212529]">
                      Default Time
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-[#111827]">
                      {item.durationLabel}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 border-t border-[#d0dae4]/70 pt-2.5 text-sm leading-relaxed text-[#111827]">
                  <span className="sr-only">Practice Format: </span>
                  <p className="min-w-0 break-words [overflow-wrap:anywhere]">
                    {item.tablePracticeFormat}
                    {item.tablePracticeBoldNote ? (
                      <>
                        {' '}
                        <strong className="font-semibold text-black">
                          {item.tablePracticeBoldNote}
                        </strong>
                      </>
                    ) : null}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={SECTION_CARD_CLASS} aria-labelledby="guide-features-heading">
          <h2
            id="guide-features-heading"
            className="mb-3 text-xl font-bold leading-snug text-[#111827]"
          >
            Key Platform Features
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-[#111827]">
            {GUIDE_FEATURES.map((feature) => (
              <li key={feature.title}>
                <strong className="font-semibold text-black">
                  {feature.title.endsWith(':') ? feature.title : `${feature.title}:`}
                </strong>{' '}
                {feature.text}
              </li>
            ))}
          </ul>
        </section>

        <section
          id="guide-faq"
          className={`${SECTION_CARD_CLASS} scroll-mt-32 sm:scroll-mt-28`}
          aria-labelledby="guide-faq-heading"
        >
          <h2
            id="guide-faq-heading"
            className="mb-4 text-xl font-bold leading-snug text-[#111827]"
          >
            Frequently Asked Questions
          </h2>
          <div className="grid gap-3">
            {GUIDE_FAQS.map((faq) => (
              <article
                key={faq.question}
                className="rounded-[8px] border border-[#d0dae4] bg-[#fbfcfe] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] transition-[border-color,background-color] duration-150 hover:border-[#9E0B0F]/30 hover:bg-white motion-reduce:transition-none sm:px-5 sm:py-4"
              >
                <h3 className="text-base font-semibold leading-snug text-[#111827]">
                  {faq.question}
                </h3>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#111827]">
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const otherSubjects = GUIDE_SUBJECTS.filter((item) => item.slug !== subject.slug);

  return (
    <div className="space-y-6">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-[13.5px] text-[#212529]"
      >
        <button
          type="button"
          onClick={() => onLaunchExams()}
          className={BREADCRUMB_BUTTON_CLASS}
        >
          CA Exam Engine
        </button>
        <span aria-hidden="true" className="text-[#64748b]">
          ›
        </span>
        <button
          type="button"
          onClick={onBackToOverview}
          className={BREADCRUMB_BUTTON_CLASS}
        >
          Guide &amp; FAQ
        </button>
        <span aria-hidden="true" className="text-[#64748b]">
          ›
        </span>
        <span aria-current="page" className="font-medium text-[#111827]">
          {subject.name}
        </span>
      </nav>

      <article className="overflow-hidden rounded-[8px] border border-[#d7dfe7] bg-white shadow-[0_2px_10px_rgba(15,23,42,0.05)]">
        <div className="icab-red-banner flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-white">
          <span className="text-base font-semibold tracking-tight text-white sm:text-[17px]">
            {subject.name}
          </span>
          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
            <span className="rounded-[4px] border border-white/20 bg-black/20 px-2.5 py-1 font-medium text-white">
              {subject.marksLabel}
            </span>
            <span className="rounded-[4px] border border-white/20 bg-black/20 px-2.5 py-1 font-medium text-white">
              {subject.durationLabel}
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <h1 className="text-[22px] font-bold leading-snug tracking-tight text-[#111827] sm:text-[26px]">
            {subject.heroTitle}
          </h1>

          <div className="mt-3 flex flex-wrap gap-2">
            {subject.heroTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-full border border-[#d0dae4] bg-[#f8fafc] px-3 py-1 text-xs font-semibold leading-snug text-[#111827]"
              >
                {tag}
              </span>
            ))}
          </div>

          <p className="mt-4 text-[15px] leading-relaxed text-[#111827]">
            {subject.heroIntro}
          </p>

          {subject.callout ? (
            <div className="mt-4 rounded-[8px] border border-[#9E0B0F]/25 border-l-4 border-l-[#9E0B0F] bg-[#fffafa] px-4 py-3 text-[14.5px] leading-relaxed text-[#111827] shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
              <strong className="font-semibold text-black">
                {subject.callout.title.endsWith(':')
                  ? subject.callout.title
                  : `${subject.callout.title}:`}
              </strong>{' '}
              {subject.callout.text}
            </div>
          ) : null}

          <p className="mt-4 text-[15px] leading-relaxed text-[#111827]">
            <strong className="font-semibold text-black">
              Practice format on CA Exam Engine:
            </strong>{' '}
            {subject.practiceFormatSummary}
          </p>

          <div className="mt-5 flex flex-col items-stretch gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => onLaunchExams(subject.examFilterSubject)}
              className={PRIMARY_CTA_CLASS}
            >
              <span>{subject.ctaLabel}</span>
            </button>
            <button
              type="button"
              onClick={onBackToOverview}
              className={SECONDARY_CTA_CLASS}
            >
              <span aria-hidden="true">←</span>
              <span>All Guides &amp; FAQ</span>
            </button>
          </div>
        </div>
      </article>

      <section className={SECTION_CARD_CLASS} aria-labelledby="subject-weight-heading">
        <h2
          id="subject-weight-heading"
          className={`text-xl font-bold leading-snug text-[#111827]${subject.weightIntro ? '' : ' mb-4'}`}
        >
          ICAB Syllabus 2025 Weighting &amp; Syllabus Breakdown
        </h2>
        {subject.weightIntro ? (
          <p className="mt-1.5 mb-4 text-[14.5px] leading-relaxed text-[#212529]">
            {subject.weightIntro}
          </p>
        ) : null}

        {/* Desktop & Tablet Table */}
        <div className="hidden overflow-x-auto rounded-[8px] border border-[#d7dfe7] bg-white md:block">
          <table className="w-full table-fixed border-collapse text-left text-[14.5px]">
            <thead>
              <tr className="border-b border-[#d7dfe7] bg-[#f1f5f9] text-[#111827]">
                <th scope="col" className="w-[24%] px-3.5 py-3 font-semibold">
                  Syllabus Area
                </th>
                <th scope="col" className="w-[20%] px-3.5 py-3 font-semibold">
                  Weight
                </th>
                <th scope="col" className="w-[56%] px-3.5 py-3 font-semibold">
                  Key Examinable Topics
                </th>
              </tr>
            </thead>
            <tbody>
              {subject.weightRows.map((row) => {
                const widthPct = clampPct(row.weightPct);
                return (
                  <tr
                    key={row.area}
                    className="border-b border-[#d7dfe7] transition-colors duration-150 last:border-b-0 hover:bg-[#f8fafc]"
                  >
                    <td className="break-words px-3.5 py-3 align-top text-[#111827]">
                      <strong className="font-semibold text-black">{row.area}</strong>
                    </td>
                    <td className="px-3.5 py-3 align-top tabular-nums">
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="text-[13.5px] font-bold leading-tight text-[#111827]">
                          {row.weightLabel}
                        </span>
                        {row.weightSub ? (
                          <span className="text-[11.5px] font-medium leading-tight text-[#212529]">
                            {row.weightSub}
                          </span>
                        ) : null}
                        <span
                          aria-hidden="true"
                          className="mt-0.5 block h-[7px] w-full max-w-[100px] overflow-hidden rounded-full bg-slate-900/10 shadow-[inset_0_1px_2px_rgba(15,23,42,0.12)]"
                        >
                          <span
                            className="block h-full rounded-full bg-gradient-to-r from-[#9E0B0F] to-[#c61a20]"
                            style={{ width: `${widthPct}%` }}
                          />
                        </span>
                      </div>
                    </td>
                    <td className="break-words px-3.5 py-3 align-top leading-relaxed text-[#111827] [overflow-wrap:anywhere]">
                      {row.topics}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="grid gap-3 md:hidden">
          {subject.weightRows.map((row) => {
            const widthPct = clampPct(row.weightPct);
            return (
              <div
                key={row.area}
                className="min-w-0 rounded-[8px] border border-[#d0dae4] bg-white p-4 shadow-[0_2px_6px_rgba(15,23,42,0.04)]"
              >
                <div className="min-w-0 break-words text-[15px] leading-snug text-[#111827] [overflow-wrap:anywhere]">
                  <strong className="font-semibold text-black">{row.area}</strong>
                </div>

                <div className="mt-2.5 flex min-w-0 flex-col gap-1 tabular-nums">
                  <span className="text-[13.5px] font-bold leading-tight text-[#111827]">
                    {row.weightLabel}
                  </span>
                  {row.weightSub ? (
                    <span className="min-w-0 break-words text-xs font-medium leading-snug text-[#212529]">
                      {row.weightSub}
                    </span>
                  ) : null}
                  <span
                    aria-hidden="true"
                    className="mt-0.5 block h-[7px] w-full max-w-[240px] overflow-hidden rounded-full bg-slate-900/10 shadow-[inset_0_1px_2px_rgba(15,23,42,0.12)]"
                  >
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-[#9E0B0F] to-[#c61a20]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </span>
                </div>

                <p className="mt-3 min-w-0 break-words border-t border-[#d0dae4]/70 pt-2.5 text-sm leading-relaxed text-[#111827] [overflow-wrap:anywhere]">
                  {row.topics}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className={SECTION_CARD_CLASS} aria-labelledby="subject-strategy-heading">
        <h2
          id="subject-strategy-heading"
          className="mb-4 text-xl font-bold leading-snug text-[#111827]"
        >
          Weight-Based Study &amp; Exam Strategy
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {subject.strategies.map((strategy) => (
            <article
              key={`${strategy.badge}-${strategy.title}`}
              className="flex min-w-0 flex-col rounded-[8px] border border-[#d0dae4] bg-[#fbfcfe] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] transition-[border-color,background-color] duration-150 hover:border-[#9E0B0F]/30 hover:bg-white motion-reduce:transition-none sm:last:odd:col-span-2 lg:last:odd:col-span-1"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.01em] ${PRIORITY_BADGE_CLASSES[strategy.priority]}`}
                >
                  {strategy.badge}
                </span>
                <span className="text-xs font-semibold tabular-nums text-[#212529]">
                  {strategy.share}
                </span>
              </div>
              <h3 className="break-words text-[15.5px] font-semibold leading-snug text-[#111827]">
                {strategy.title}
              </h3>
              <p className="mt-1.5 break-words text-[14.5px] leading-relaxed text-[#111827]">
                {strategy.text}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className={SECTION_CARD_CLASS} aria-labelledby="subject-core-areas-heading">
        <h2
          id="subject-core-areas-heading"
          className="mb-3 text-xl font-bold leading-snug text-[#111827]"
        >
          Core Syllabus Areas Covered
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-[#111827]">
          {subject.coreAreas.map((area) => (
            <li key={area} className="break-words">
              {area}
            </li>
          ))}
        </ul>
      </section>

      <section className={SECTION_CARD_CLASS} aria-labelledby="subject-tip-heading">
        <h2
          id="subject-tip-heading"
          className="mb-2.5 text-xl font-bold leading-snug text-[#111827]"
        >
          Exam Prep Tip
        </h2>
        <p className="text-[15px] leading-relaxed text-[#111827]">{subject.prepTip}</p>
      </section>

      <section className={SECTION_CARD_CLASS} aria-labelledby="other-subjects-heading">
        <h2
          id="other-subjects-heading"
          className="mb-4 text-xl font-bold leading-snug text-[#111827]"
        >
          Other Certificate Level Subjects
        </h2>
        <div className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 min-[900px]:grid-cols-3">
          {otherSubjects.map((other) => (
            <button
              key={other.slug}
              type="button"
              onClick={() => onSelectSubject(other.slug)}
              className="flex min-w-0 flex-col items-start rounded-[8px] border border-[#d0dae4] bg-white px-4 py-3.5 text-left text-[#111827] shadow-[0_2px_6px_rgba(15,23,42,0.04)] transition-[border-color,background-color,box-shadow] duration-150 hover:border-[#9E0B0F]/40 hover:bg-[#f8fafc] hover:shadow-[0_4px_12px_rgba(15,23,42,0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629e] motion-reduce:transition-none"
            >
              <strong className="break-words text-[15px] font-semibold leading-snug text-[#111827]">
                {other.name}
              </strong>
              <span className="mt-1 text-xs font-medium tabular-nums text-[#212529]">
                {other.marksLabel} · {other.durationLabel}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
