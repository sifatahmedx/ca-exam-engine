# CA Exam Engine

Zero-backend, client-side timed practice application tailored for Chartered Accountancy (ICAB Certificate Level) examinations across **Accounting**, **Business, Technology & Finance**, **Information Technology**, and related subjects.

**Live site:** https://sifatahmedx.github.io/ca-exam-engine/

## Features

- **Bundled ICAB Certificate Level Sample Papers**: Preloaded papers across all 7 Certificate Level subjects — **Accounting** (100 marks: 40-mark IAS 7 Cash Flow Scenario + 24 × 2.5-mark short questions), **Assurance** (100 marks: 50 × 2-mark questions), **Business, Technology & Finance** (100 marks: 50 × 2-mark questions), **Information Technology** (50 marks: 50 × 1-mark questions), **Business Law** (94 marks: 47 × 2-mark questions), **Management Information** (100 marks: 20-mark Budgeted Income Statement & Balance Sheet Scenario + 32 × 2.5-mark short questions), and **Principles of Taxation** (100 marks: two 10-mark multi-part tax cases + 40 × 2-mark questions) — all with a 60-minute default timer, lazy-loaded for every visitor.
- **Adaptive ICAB CBT Exam Window**: Responsive computer-based testing interface with a pinned `Time left` countdown pill, **One by one / All** slide toggle, section filter pills, collapsible/sticky Quiz navigation, floating calculator, and frosted glass controls across desktop and mobile viewports.
- **Six CA Question Formats**: Supports Single-Choice, selection-capped Multiple-Response ("Select N"), Multi-Part (including True/False & sub-calculations), Select-Blank dropdowns, strict Numeric Entry, and full Scenario Pro-forma Statements.
- **Scenario Split-Pane & Built-in Calculator**: Long-form Scenarios display sticky tabbed Exhibits (Statements of Financial Position, Profit or Loss, Additional Information tables, and Notes) alongside an interactive Pro-forma Statement and a floating scratchpad calculator.
- **Add Custom Exams**: Click **+ Add Exam** in the menu bar to paste or upload JSON exams locally (saved in your browser's IndexedDB), or use **Copy Extraction Prompt** to convert CA / ICAB / ICAEW PDFs with an LLM.
- **Exam Discipline**: Wall-clock countdown timer (`endsAt`), automatic submission on expiration, strict Answer Isolation until submission, reversible Question Flags, and refresh-safe progress recovery.
- **Detailed Review & Retry**: Marks & Score percentage against configurable Pass Threshold, pro-rata Partial Credit breakdowns by Subject and Section, filterable explanations, local Attempt History (last 15), and **Practice Wrong & Unanswered**.

## Local Development

```bash
pnpm install
pnpm dev
```

Useful checks:

```bash
pnpm typecheck
pnpm test:run
pnpm build
```

## Adding New Built-in Exams for All Users

1. Place any valid `.json` exam file under `src/data/exams/` (discovered automatically via `import.meta.glob`).
2. Add its static card metadata (label, subject group, question count, total marks, duration, exhibit count, key status) in `src/data/caExams.ts` and update `src/data/data.test.ts` if needed.
3. Run `pnpm typecheck && pnpm test:run`, commit, and push — `.github/workflows/deploy-pages.yml` automatically tests, builds, and deploys GitHub Pages.

## Credits

- Skeleton built by [Siyam Ahmed](https://github.com/siyam-eng)
- Managed and customized for ICAB practice by [Sifat Ahmed](https://github.com/sifatahmedx)
