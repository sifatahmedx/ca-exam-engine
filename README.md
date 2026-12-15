# CA Exam Engine

CA Exam Engine is a timed practice application tailored for Chartered Accountancy (ICAB Certificate Level) examinations across all seven subjects: **Accounting**, **Assurance**, **Business, Technology & Finance**, **Business Law**, **Information Technology**, **Management Information (MGT)**, and **Principles of Taxation** — backed by **Cloudflare Workers + D1 SQLite** for the shared live Leaderboard and added Custom Exams.

**Live sites:**
- **Cloudflare:** https://ca-exam-engine.ca-exam-engine.workers.dev/
- **GitHub Pages:** https://sifatahmedx.github.io/ca-exam-engine/

## Features

- **Bundled ICAB Certificate Level Sample Papers**: Preloaded papers across all 7 Certificate Level subjects — **Accounting** (100 marks: 40-mark IAS 7 Cash Flow Scenario + 24 × 2.5-mark short questions), **Assurance** (100 marks: 50 × 2-mark questions), **Business, Technology & Finance** (100 marks: 50 × 2-mark questions), **Information Technology** (50 marks: 50 × 1-mark questions), **Business Law** (94 marks: 47 × 2-mark questions), **Management Information** (100 marks: 20-mark Budgeted Income Statement & Balance Sheet Scenario + 32 × 2.5-mark short questions), and **Principles of Taxation** (100 marks: two 10-mark multi-part tax cases + 40 × 2-mark questions) — all with a 90-minute default timer, lazy-loaded for every visitor.
- **7-Course Frosted-Glass Live Leaderboard (Server-Graded on Cloudflare D1)**: Click **Leaderboard** beside **+ Add Exam** in the header to open 7 separate frosted-glass course leaderboards (`Accounting`, `Assurance`, `Business & Finance`, `Business Law`, `Info Tech`, `MGT`, `Taxation`). Both the course definitions and student scores live in a private Cloudflare D1 SQLite database served through a Cloudflare Worker ([`docs/cloudflare-d1-backend.md`](docs/cloudflare-d1-backend.md)). Attempts receive a one-time server token (`POST /api/attempts/start`) and raw answers are graded strictly server-side (`POST /api/attempts/submit`) against private `official_exam_keys` (closing direct score injection and replays), auto-refreshing every 15 seconds while merging formatting/syntax variants of the same human name and keeping stylized code names separate.
- **Adaptive ICAB CBT Exam Window**: Responsive computer-based testing interface with ICAB blue/red frosted-glass headers, Apple UI chrome typography paired with `Inter` + `Noto Sans Bengali` reading fonts for questions, a pinned `Time left` countdown pill, touch-ready **Exams / History** and **One by one / All** slide toggles, section filter pills, collapsible/sticky Quiz navigation, floating calculator, and always-visible clickable **Flagged** question quick-jump pills on iPad, tablet, mobile, and desktop.
- **Six CA Question Formats**: Supports Single-Choice, selection-capped Multiple-Response ("Select N"), Multi-Part (including True/False & sub-calculations), Select-Blank dropdowns, strict Numeric Entry, and full Scenario Pro-forma Statements (numeric and dropdown Add/Less rows).
- **Scenario Split-Pane & Built-in Calculator**: Long-form Scenarios display Exhibits (Statements of Financial Position, Profit or Loss, Additional Information tables, and Notes) alongside an interactive Pro-forma Statement (split side-by-side on desktop, tabbed on tablet/mobile) and a floating scratchpad calculator.
- **Add Custom Exams (Google Gemini Workflow)**: Click **+ Add Exam** in the header bar to open the unified modal:
  - Choose between two built-in Google Gemini prompts — **Question Paper Only** (`AI Answers`, Gemini solves and keys `"keyStatus": "unofficial-ai"`) or **Question Paper + Answer Sheet** (`Official Answers`, Gemini transcribes `"keyStatus": "official"`).
  - Enter **Your Name** (pre-filled automatically from your saved exam name, shown on the card as **Added by &lt;Name&gt;**), copy a prompt with **Copy Prompt** or **Show prompt**, then paste Gemini's reply or upload a `.json` file (stored in **Cloudflare D1** across all users, with public deletion disabled so only the site administrator can moderate exams).
- **Exam Discipline & Deferred AI Key Notice**: Wall-clock countdown timer (`endsAt`), automatic submission on expiration, strict Answer Isolation until submission, reversible Question Flags, and refresh-safe progress recovery. AI-generated key warnings stay hidden during the Attempt and appear prominently on the **Result & Solution** page.
- **Detailed Review & Retry**: Marks & Score percentage against configurable Pass Threshold, Section and Subject Breakdowns, marks-weighted Accuracy, filterable explanations (`All`, `Correct`, `Partial`, `Wrong`, `Unanswered`, `Flagged`), local Attempt History (last 15), and **Practice Wrong, Partial & Unanswered**.

## Project Structure

```text
├── index.html                           # App entry, transparent ICAB crest PNG favicon & title
├── public/
│   ├── favicon.png                      # 64×64 transparent ICAB crest tab icon
│   └── apple-touch-icon.png             # 180×180 transparent ICAB crest home-screen icon
├── cloudflare/
│   ├── schema.sql                       # Cloudflare D1 SQLite schema & 7 seeded courses
│   └── worker.js                        # Unified Worker (SPA Static Assets + server-graded D1 API)
├── scripts/
│   └── extract-grading-keys.mjs         # Extracts private D1 grading keys from bundled sample JSONs
├── docs/
│   ├── adr/                             # Architecture Decision Records (0001–0005)
│   ├── agents/                          # Repository workflow conventions
│   ├── cloudflare-d1-backend.md         # Cloudflare D1 + Workers schema, routes & privacy guide
│   ├── apps-script/leaderboard.gs       # Legacy Google Apps Script endpoint (archived reference)
│   ├── leaderboard-google-sheets.md     # Legacy Google Sheets setup guide (archived reference)
│   └── sample-answer-keys.md            # Answer keys & verification notes for bundled papers
├── GLOSSARY.md                          # Canonical domain vocabulary
└── src/
    ├── App.tsx                          # Top-level state machine, Answer Isolation & IndexedDB sync
    ├── index.css                        # Tailwind v4 tokens, Apple UI vs reading fonts, frosted glass
    ├── config/
    │   ├── api.ts                       # Cloudflare Worker API base URL & offline test isolation
    │   └── leaderboard.ts               # 7 official fallback courses, 33% threshold & leaderboard route
    ├── components/
    │   ├── AddExamModal.tsx             # 2-step Custom Exam import modal (Gemini prompt + paste/upload)
    │   ├── GeminiPromptPicker.tsx       # 2-mode Google Gemini prompt selector, copy & dropdown preview
    │   ├── AppFooter.tsx                # ICAB blue footer bar with repository credits
    │   ├── CalculatorPopover.tsx        # Floating keyboard-accessible basic calculator
    │   ├── FinancialTable.tsx           # Accounting schedule renderer (indentation, subtotals, totals)
    │   ├── IcabBrandMark.tsx            # Transparent dark-header ICAB logo mark
    │   ├── ModalDialog.tsx              # Accessible native <dialog> wrapper
    │   ├── MoodleQuestionMeta.tsx       # Question status, section pill, marks & Flag button
    │   ├── QuestionCard.tsx             # Single-Choice, Multiple-Response, Multi-Part, Select-Blank & Numeric
    │   ├── RichText.tsx                 # Safe inline markup parser (__underline__, **bold**, *italic*)
    │   ├── ScenarioWorkspace.tsx        # Split-pane Scenario Exhibits & interactive Pro-forma Statement
    │   ├── SegmentedToggle.tsx          # Touch & pointer frosted-glass sliding 2-option toggle
    │   └── StartExamModal.tsx           # Required Student Name, duration/pass overrides & section summary
    ├── data/
    │   ├── caExams.ts                   # Static catalog + lazy loader (import.meta.glob)
    │   ├── extractionPrompt.ts          # Gemini prompts for Question-Only (AI) & Official Answer Sheet JSON
    │   └── exams/                       # 7 bundled ICAB Certificate Level sample paper JSONs
    ├── domain/                          # Pure validation/parsing, strict numeric parsing, scoring & timer logic
    ├── storage/                         # IndexedDB (History + Custom Exams) & localStorage (Attempt/Leaderboard)
    ├── utils/                           # Formatting helpers & CA subject badge styles
    └── views/
        ├── SetupView.tsx                # Homepage Exams library, subject filters, History, Leaderboard & Add Exam
        ├── LeaderboardView.tsx          # All-glassy 7-course live rankings (33%+ qualification, 15s auto-sync)
        ├── ExamView.tsx                 # Live CBT exam window, Quiz navigation, mobile/iPad bar & Summary
        └── ResultView.tsx               # Post-submission Score, Breakdowns, Leaderboard status & Question review
```

## Local Development

```bash
npm install
npm run dev
```

Useful checks:

```bash
npm run typecheck
npm run test:run
npm run build
```

## Adding New Built-in Exams for All Users

1. Place any valid `.json` exam file under `src/data/exams/` (discovered automatically via `import.meta.glob`).
2. Add its static card metadata (label, subject group, question count, total marks, duration, exhibit count, key status) in `src/data/caExams.ts` and update `src/data/data.test.ts` if needed.
3. Run `npm run typecheck && npm run test:run`, commit, and push — `.github/workflows/deploy-pages.yml` automatically tests, builds, and deploys GitHub Pages.

## Credits

- Skeleton built by [Siyam Ahmed](https://github.com/siyam-eng)
- Managed and customized for ICAB practice by [Sifat Ahmed](https://github.com/sifatahmedx)
