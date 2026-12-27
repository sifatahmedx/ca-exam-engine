# CA Exam Engine

Practice for ICAB Certificate Level exams in a clean, timed computer-based test environment right in your browser. Built for Chartered Accountancy students in Bangladesh — no sign-up required.

**Live site: [https://caexam.pages.dev](https://caexam.pages.dev)**

![CA Exam Engine](public/og-homepage.jpg)

CA Exam Engine is a free, browser-based mock exam platform covering all seven ICAB Certificate Level subjects. Pick a paper, set your timer, and start practicing right away — with instant marking, detailed answer reviews, syllabus guides, and live leaderboards for every course.

## Subjects Covered

| Subject | Marks | Default Time | Notes |
| --- | :---: | :---: | --- |
| **Accounting** | 100 | 90 min | Financial statement scenarios & objective questions |
| **Assurance** | 100 | 90 min | Controls, evidence, ethics & assurance concepts |
| **Business, Technology & Finance** | 100 | 90 min | Finance, governance, economics & technology |
| **Business Law** | 100 | 90 min | Practice sets on BD statutes; main exam is written format — 50 marks / 1 hr |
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
  Turn past papers or question banks into shareable mock exams using two ready-to-use Google Gemini prompts — one for papers with official answer keys and one for unsolved papers.

## Tech Stack

- **UI:** React, TypeScript, Tailwind CSS
- **Build & Tooling:** Vite, Vitest
- **Hosting & Database:** Cloudflare Pages & D1

## Run Locally

Want to run the frontend or test suite on your machine? Install dependencies and use the scripts below:

```bash
npm install
npm run dev:vite      # Start the frontend dev server
npm run typecheck     # Check TypeScript types
npm run test:run      # Run the test suite
npm run build         # Build for production
```

The Vite dev server starts with the built-in papers and offline mode — no backend setup is required to browse the app or run tests.

## Credits

- Skeleton by [Siyam Ahmed](https://github.com/siyam-eng)
- Maintained by [Sifat Ahmed](https://github.com/sifatahmedx)

## Disclaimer

This is a community-built mock test platform created for exam practice and revision. It is not affiliated with, endorsed by, or officially connected to the Institute of Chartered Accountants of Bangladesh (ICAB).
