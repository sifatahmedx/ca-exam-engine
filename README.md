# CA Exam Engine

CA Exam Engine is a timed computer-based exam practice application for Chartered Accountancy (ICAB Certificate Level) across all seven subjects: **Accounting**, **Assurance**, **Business, Technology & Finance**, **Business Law**, **Information Technology**, **Management Information (MGT)**, and **Principles of Taxation** — backed by a shared live Leaderboard and shared Custom Exams on Cloudflare Pages and D1.

**Live site:** https://caexam.pages.dev/

## Architecture & Data Flow

- **Hosting & API Routing**: Served from **Cloudflare Pages** (`https://caexam.pages.dev/`). The Vite/React SPA is delivered as static assets alongside a same-origin `/api/*` and `/health` Worker bound to Cloudflare D1. An isolated `redirect-worker/` handles legacy domain forwarding without serving application assets or accessing D1.
- **Client Storage Split**: Active Attempt state, active result pointer, saved student name, and cached official metadata/leaderboard fallbacks are stored synchronously in `localStorage` for immediate reload recovery. Completed Attempt History (capped at the 15 most recent full snapshots) and the offline Custom Exam cache are stored asynchronously in IndexedDB.
- **Live Metadata & Offline Fallback**: Official exam titles and default durations sync from the Cloudflare database on load and fall back to bundled static catalog metadata (`src/data/caExams.ts`) when offline.
- **Authoritative Scoring**: Full official and shared exam Attempts request a one-time server attempt token on start and submit raw answers on completion for server-side grading and leaderboard updates; local scoring handles offline review and Retry Attempts.

## Functionality

- **7 ICAB Certificate Level Subjects & Exam Library**:
  - Covers **Accounting**, **Assurance**, **Business, Technology & Finance**, **Business Law**, **Information Technology**, **Management Information (MGT)**, and **Principles of Taxation**, combining bundled lazy-loaded papers (`src/data/exams/`) with database-synced official/promoted papers and shared Custom Exams.
  - Subjects are listed alphabetically with category filters (no separate `Custom` category filter); bundled and administrator-promoted exams carry **Official** badges, while community uploads display **Added by &lt;Name&gt;**.
  - Automatic descending exam sequencing (`src/utils/examOrder.ts`) orders exams within each subject by title progression indicators (**Final** → **Pre-Final / Mock** → **Advanced** → **Intermediate** → **Level 3** → **Level 2** → **Level 1** → **Introductory** → **Sample**) without hardcoded exam-title lists.
  - Includes the **Information Technology** exam format notice (`Note: The main exam will be based on 25 MCQ only.`).
- **Six Question Formats & Scenario Workspace**:
  - Supports **Single-Choice**, selection-capped **Multiple-Response** ("Select N"), **Multi-Part** (including True/False and sub-calculations), **Select-Blank** inline dropdowns, strict **Numeric Entry** (plain numbers with optional tolerance), and **Scenario** questions pairing multi-table reference **Exhibits** with an interactive **Pro-forma Statement** (independent numeric, subtotal, total, and Add/Less dropdown rows).
  - Includes a keyboard-accessible scratchpad **Calculator** during Attempts.
- **Exam Execution, Answer Isolation & Retry**:
  - Wall-clock countdown deadline (`endsAt`) capped at a **120-minute maximum** across all exams and courses, with automatic submission upon expiration and reload-safe progress recovery.
  - Strict **Answer Isolation** (`stripAnswerSecrets`) removes correct answers, tolerances, and explanations before an Attempt starts; AI-key notices (`unofficial-ai` vs `official`) are deferred to the Result & Solution view.
  - Supports one-by-one or all-questions navigation, section filters, reversible **Flags**, post-submission score/section/subject breakdowns, marks-weighted Accuracy, filterable review (`All`, `Correct`, `Partial`, `Wrong`, `Unanswered`, `Flagged`), **Retry Attempt** (wrong, partial, and unanswered questions), and local **Attempt History** (last 15).
- **Answer-Review Interactive Dictionary Lookup**:
  - Selecting or hovering words/phrases during post-submission review opens `SelectionLookupPopover` (`src/utils/selectionLookup.ts`, `src/data/caGlossary.ts`).
  - Resolves terms in priority order: (1) in-question parenthetical acronym expansion, (2) instant offline CA/ICAB syllabus glossary, (3) online English dictionary and relevant Wikipedia summaries with in-memory LRU caching, and (4) contextual Google Search fallback.
- **7-Course Live Leaderboard**:
  - Dedicated leaderboards for all 7 courses (`Accounting`, `Assurance`, `Business & Finance`, `Business Law`, `Info Tech`, `MGT`, `Taxation`) with **Course Overall** cumulative marks-weighted rankings across bundled and administrator-promoted official exams (**33%+** qualification threshold per exam), inline **per-exam** rankings, and standalone rankings for unpromoted **Custom Exams**.
  - Auto-refreshes every 15 seconds, grades qualifying full attempts server-side via one-time attempt tokens, excludes Retry Attempts, and normalizes human name variants while keeping stylized code names/handles separate.
- **In-App Guide, Subject Syllabus Breakdowns & Reverse-Step Navigation**:
  - `GuideView` (`src/views/GuideView.tsx`, `src/data/guideData.ts`) renders the Guide & FAQ overview and all 7 ICAB Syllabus 2025 subject breakdowns directly inside the React app alongside static SEO pages (`public/guide/`, `public/subjects/*/`).
  - `workspaceHistory` (`src/utils/workspaceHistory.ts`) provides reverse-step browser history (`Exams` base → `History` / `Guide` / `Leaderboard` → Subject detail) so toggling back to `Exams` pops history rather than pushing forward loops, and `Start <Subject> Mock Exam` jumps back to `Exams` pre-filtered to that subject.
- **Custom Exam Import Workflow (Google Gemini)**:
  - Unified **Add Exam** modal (`AddExamModal`, `GeminiPromptPicker`) provides two prompt modes aligned to the ICAB Syllabus 2025: **Without Answers** (`keyStatus: "unofficial-ai"`, AI-solved) and **With Answers** (`keyStatus: "official"`, from official answer keys), auto-detecting single exam papers or ICAEW/Kaplan/BPP question banks.
  - Supports uploading a `.json` file (Priority 1) or pasting raw JSON text (Priority 2), includes an in-modal **How it works** guide, validates against the strict Exam schema, and records required author attribution (`Added by <Name>`).

## Security & Integrity

- **Parameterized Queries**: Backend D1 queries use bound parameters with zero raw SQL string interpolation.
- **Server-Side Grading & Attempt Tokens**: Leaderboard-eligible Attempts use one-time server-issued attempt tokens and server-side scoring rather than trusting client-computed marks.
- **Input Validation & Bounds**: Both client and server enforce strict schema validation, duration caps (120 minutes maximum), identifier checks, and field/question count limits.
- **HTTP Security Headers**: Defense-in-depth headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) are applied to static assets via `public/_headers` and to API responses.
- **XSS-Safe Rendering**: All question, exhibit, option, and explanation markup (`__underline__`, `**bold**`, `*italic*`, `\n`) renders strictly as React nodes with zero `dangerouslySetInnerHTML`.
- **Backend Separation**: Server-side Worker logic, routing configuration, database schema, and official grading keys are maintained privately outside this public repository and staged only at build/deploy time.

## Project Structure

```text
├── index.html                           # App entry, metadata, JSON-LD & favicon/manifest links
├── wrangler.toml                        # Cloudflare Pages config & D1 binding
├── .github/workflows/
│   └── ci.yml                           # Typecheck, Vitest & Vite build verification
├── redirect-worker/                     # Isolated stateless redirect Worker config & entrypoint
│   ├── worker.js                        # Legacy domain redirect handler
│   └── wrangler.toml                    # Standalone redirect Worker config
├── scripts/
│   └── stage-pages.mjs                  # Builds Pages bundle & stages backend worker/routes into dist/
├── public/
│   ├── _headers                         # Cloudflare Pages HTTP security headers
│   ├── guide/                           # Static SEO Guide & FAQ page
│   ├── subjects/                        # Static SEO subject guide pages (7 ICAB subjects)
│   ├── llms.txt                         # Structured plain-text summary for AI crawlers
│   ├── og-homepage.jpg                  # Open Graph / social preview image
│   ├── logo-header-white.png            # White header logo asset for static SEO pages
│   ├── seo-pages.css                    # Stylesheet for static SEO guide pages
│   ├── seo-toggle.js                    # Segmented navigation script for static SEO pages
│   ├── robots.txt                       # Crawler directives & sitemap reference
│   ├── sitemap.xml                      # Canonical sitemap for https://caexam.pages.dev/
│   ├── site.webmanifest                 # Web app manifest & icon definitions
│   ├── google8f6e37bef6542923.html      # Search Console verification file
│   ├── apple-touch-icon.png             # Apple touch home-screen icon
│   ├── favicon.ico                      # Multi-size browser favicon
│   ├── favicon.png                      # PNG browser favicon
│   ├── favicon-16x16.png                # 16×16 favicon
│   ├── favicon-32x32.png                # 32×32 favicon
│   ├── icon-192x192.png                 # 192×192 PWA icon
│   ├── icon-512x512.png                 # 512×512 PWA icon
│   └── icon-maskable-512x512.png        # 512×512 maskable PWA icon
├── docs/
│   ├── adr/                             # Architecture Decision Records (0001–0006)
│   └── agents/                          # Repository workflow conventions
├── GLOSSARY.md                          # Canonical domain vocabulary
└── src/
    ├── App.tsx                          # Top-level state machine, Answer Isolation & live metadata/storage sync
    ├── index.css                        # Application stylesheet & Tailwind v4 configuration
    ├── main.tsx                         # React root mount
    ├── assets/
    │   ├── logo-header-white.png        # Header brand asset
    │   └── logo-light.png               # Light-surface brand asset
    ├── config/
    │   ├── api.ts                       # Same-origin Pages API base URL resolver & test offline isolation
    │   └── leaderboard.ts               # 7 official fallback courses, 33% threshold & IT 25-MCQ notice
    ├── components/
    │   ├── AddExamModal.tsx             # 2-step Custom Exam import modal (How it works guide, Gemini prompt + paste/upload)
    │   ├── AppFooter.tsx                # Application footer with repository credits
    │   ├── CalculatorPopover.tsx        # Keyboard-accessible basic calculator popover
    │   ├── FinancialTable.tsx           # Structured accounting schedule renderer (headings, lines, subtotals, totals)
    │   ├── GeminiPromptPicker.tsx       # 2-mode Google Gemini prompt selector, copy & preview
    │   ├── IcabBrandMark.tsx            # Brand logo component
    │   ├── ModalDialog.tsx              # Accessible native <dialog> wrapper
    │   ├── MoodleQuestionMeta.tsx       # Question status, section label, marks & Flag control
    │   ├── QuestionCard.tsx             # Single-Choice, Multiple-Response, Multi-Part, Select-Blank & Numeric
    │   ├── RichText.tsx                 # XSS-safe inline markup renderer (__underline__, **bold**, *italic*)
    │   ├── ScenarioWorkspace.tsx        # Split/tabbed Scenario Exhibits & interactive Pro-forma Statement
    │   ├── SegmentedToggle.tsx          # Pointer- and touch-enabled 2- or 3-option segmented toggle
    │   ├── SelectionLookupPopover.tsx   # Answer-review text selection/hover dictionary & glossary lookup popover
    │   └── StartExamModal.tsx           # Required Student Name, 120-min capped duration/pass overrides & section summary
    ├── data/
    │   ├── caExams.ts                   # Bundled catalog fallback + lazy JSON loader (import.meta.glob)
    │   ├── caGlossary.ts                # Offline CA/ICAB syllabus glossary & acronym definitions
    │   ├── extractionPrompt.ts          # Gemini prompts (Without Answers / With Answers, .json file + text fallback)
    │   ├── guideData.ts                 # Structured ICAB Syllabus 2025 Guide & 7-subject breakdown data
    │   └── exams/                       # 6 bundled ICAB Certificate Level paper JSONs (Accounting papers are served from D1)
    ├── domain/                          # Pure schema validation/parsing, strict numeric parsing, scoring & timer logic
    ├── storage/                         # IndexedDB (History + offline Custom Exam cache), cloud sync & localStorage
    ├── utils/
    │   ├── examOrder.ts                 # Generic title-driven descending exam sequencing & subject sorting
    │   ├── format.ts                    # Score, accuracy, percentage & timestamp formatting helpers
    │   ├── selectionLookup.ts           # Multi-layer lookup engine (in-context acronym, glossary, dictionary, Wikipedia, Google)
    │   ├── subjects.ts                  # Canonical subject helper utilities
    │   └── workspaceHistory.ts          # Reverse-step browser history & route state helpers
    └── views/
        ├── SetupView.tsx                # Exams library, alphabetical subject filters, Official badges, History, Guide & Leaderboard host
        ├── GuideView.tsx                # In-app Guide & FAQ overview and 7 ICAB Syllabus 2025 subject breakdowns
        ├── LeaderboardView.tsx          # 7-course live rankings (Course Overall + per-exam, 33%+ qualification, 15s auto-sync)
        ├── ExamView.tsx                 # Live CBT exam window, question navigation, flags & attempt summary
        └── ResultView.tsx               # Post-submission Score, breakdowns, Leaderboard status, review & Selection Lookup
```

## Commands

```bash
npm install
npm run dev              # Build Pages bundle and run local Cloudflare Pages + D1 dev server
npm run dev:vite         # Frontend-only Vite dev server (HMR, no local API/D1)
npm run typecheck        # TypeScript type-checking (tsc --noEmit)
npm run test:run         # Run Vitest unit & integration test suite
npm run build            # Build static Vite bundle
npm run build:pages      # Build with VITE_BASE_PATH=/ and stage backend worker/routes into dist/
npm run deploy           # Stage and deploy to Cloudflare Pages (https://caexam.pages.dev)
npm run deploy:redirect  # Deploy isolated legacy redirect Worker
```

## Adding New Built-in Exams

1. Place a valid `.json` exam file under `src/data/exams/` (discovered automatically via `import.meta.glob`).
2. Add its fallback card metadata (label, subject group, question count, total marks, duration, exhibit count, key status) in `src/data/caExams.ts` and update `src/data/data.test.ts` as needed.
3. Run `npm run typecheck` and `npm run test:run`, then deploy with `npm run deploy` (or stage with `npm run build:pages`).

## Credits

- Skeleton by [Siyam Ahmed](https://github.com/siyam-eng)
- Managed by [Sifat Ahmed](https://github.com/sifatahmedx)
