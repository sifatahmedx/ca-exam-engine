# CA Exam Engine

[![CI](https://github.com/sifatahmedx/ca-exam-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/sifatahmedx/ca-exam-engine/actions/workflows/ci.yml)
[![Live Site](https://img.shields.io/badge/Live%20Site-caexam.pages.dev-00416B)](https://caexam.pages.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Practice for ICAB Certificate Level exams in a clean, timed computer-based test environment right in your browser. Built for Chartered Accountancy students in Bangladesh — no sign-up required.

**Live site: [https://caexam.pages.dev](https://caexam.pages.dev)**

![CA Exam Engine](public/og-homepage-v2.jpg)

CA Exam Engine (branded in-app as **CA Bangladesh · Mock Test Platform**) is a free, browser-based mock exam platform covering all seven ICAB Certificate Level subjects. Pick a paper, set your timer, and start practicing right away — with instant marking, detailed answer reviews, syllabus guides, and live leaderboards for every course.

## Subjects Covered

| Subject | Marks | Default Time | Notes |
| --- | :---: | :---: | --- |
| **Accounting** | 100 | 90 min | Financial statement scenarios & objective questions |
| **Assurance** | 100 | 90 min | Controls, evidence, ethics & assurance concepts |
| **Business, Technology & Finance** | 100 | 90 min | Finance, governance, economics & technology |
| **Business Law** | 100 | 60 min | 100 marks / 60 min written blueprint; bundled sample set is 47 questions / 94 marks (60 min) |
| **Information Technology** | 50 | 60 min | Practice sets; main exam is 25 MCQs only |
| **Management Information** | 100 | 90 min | Costing, budgeting & decision-making scenarios |
| **Principles of Taxation** | 100 | 90 min | Income Tax, VAT & Customs cases |

## Features

- **Realistic Timed Exams**
  Run full mock exams up to 120 minutes with auto-submission when time runs out, a built-in calculator, question flagging for later review, and automatic progress saving across refreshes.

- **Six Question Types**
  Practice single-choice, multiple-response, multi-part, inline dropdowns, numeric entry, and interactive accounting scenarios with reference exhibits and pro-forma statements.

- **Instant Breakdowns & Retry Mode**
  Review your score by section and subject, read detailed explanations, filter by wrong or flagged questions, retry only what you missed or skipped, and revisit your saved attempt history directly in your browser.

- **Dictionary & CA Glossary Lookup**
  Hover over or highlight any word during answer review to look up definitions from a built-in CA glossary, English dictionary, and quick summaries without leaving the page.

- **Built-in Syllabus Guide**
  Open the in-app Guide for ICAB Syllabus 2025 topic weights, exam format notes, and study strategies across all seven subjects.

- **Live 7-Course Leaderboard**
  Track rankings across dedicated boards for each course, with overall cumulative standings and per-exam boards. Full attempts scoring 33% or higher qualify automatically.

- **Community Exam Builder**
  Turn past papers or question banks into shareable mock exams using two ready-to-use Google Gemini prompts inside the in-app **+ Add Exam** modal — one for papers with official answer keys and one for unsolved papers.

## Privacy & Storage

Active attempt progress, saved attempt history, and imported custom exams stay locally in your browser (`localStorage` and IndexedDB). Only leaderboard standings and shared community exams are stored in Cloudflare D1.

## Tech Stack

- **UI:** React, TypeScript, Tailwind CSS
- **Build & Tooling:** Vite, Vitest
- **Hosting & Database:** Cloudflare Pages & D1

## Project Structure

```text
src/                      # React app, exam logic, built-in papers, and tests
public/                   # Static icons, SEO assets, syllabus guide, and subject pages
examples/                 # Sample custom exam JSON covering all six question types
scripts/                  # Build and Cloudflare Pages staging script (stage-pages.mjs)
redirect-worker/          # Legacy redirect Worker forwarding to caexam.pages.dev
wrangler.toml             # Cloudflare Pages and D1 database configuration
.github/workflows/ci.yml  # CI workflow (typecheck, tests, and production build)
```

## Run Locally

**Prerequisites:** Node.js 22+ and `pnpm` (pinned via `packageManager` to `pnpm@12.28.0`).

```bash
git clone https://github.com/sifatahmedx/ca-exam-engine.git
cd ca-exam-engine
pnpm install
pnpm dev:vite      # Start the frontend-only dev server (offline on localhost:5173)
pnpm typecheck     # Check TypeScript types
pnpm test:run      # Run the test suite once
pnpm build         # Build for production
```

Vite's default `base` (`"/"`) works for root-domain hosts (Cloudflare Pages, Vercel, Netlify, and local dev); if you fork and deploy to a `github.io/<repo>` subpath, set `VITE_BASE_PATH=/<repo>/`.

Leave `VITE_API_BASE_URL` unset or empty (see [.env.example](.env.example)):
- **`pnpm dev:vite` (`localhost:5173`)** runs in offline mode with the built-in papers — no backend setup is required to browse the app or run tests.
- **`npm run dev` (`wrangler pages dev dist` on `localhost:8788`)** and **Cloudflare Pages deployments** automatically use same-origin `/api/*` when `VITE_API_BASE_URL` is empty. Set `VITE_API_BASE_URL` only if you want to point a standalone Vite dev server at a custom backend origin.

The Cloudflare Pages Worker API (`worker.js`), `pages-routes.json`, and D1 (`ca-exam-engine-db`) schema/grading keys are intentionally excluded from this public repository and staged externally via `CA_PRIVATE_CF_DIR` (see [wrangler.toml](wrangler.toml), [.env.example](.env.example), and [scripts/stage-pages.mjs](scripts/stage-pages.mjs)).

## Contributing

Bug reports, UI/code pull requests, and new mock papers are all welcome! Share exam papers through the in-app **+ Add Exam** workflow, or author and submit custom exam JSON files directly using [examples/custom-exam.example.json](examples/custom-exam.example.json) without relying on Gemini. Submit papers and bug reports on [GitHub Issues](https://github.com/sifatahmedx/ca-exam-engine/issues).

Before opening a pull request, run `pnpm typecheck && pnpm test:run && pnpm build` (`pnpm test:run` runs Vitest once non-interactively, while `pnpm test` runs watch mode).

Please use `pnpm` instead of `npm` or `yarn` so contributors stay on a single lockfile (`pnpm-lock.yaml`).

## Credits

- Skeleton by [Siyam Ahmed](https://github.com/siyam-eng)
- Maintained by [Sifat Ahmed](https://github.com/sifatahmedx)

## Disclaimer

This is a community-built mock test platform created for exam practice and revision. It is not affiliated with, endorsed by, or officially connected to the Institute of Chartered Accountants of Bangladesh (ICAB).

## License

Released under the [MIT License](./LICENSE).
