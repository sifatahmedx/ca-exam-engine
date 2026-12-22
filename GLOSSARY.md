# CA Exam Engine

A client-side timed practice environment tailored for Chartered Accountancy (ICAB Certificate Level) examinations across Accounting, Assurance, Business, Technology & Finance, Business Law, Information Technology, Management Information, and Principles of Taxation.

## Content & Structure

**Exam**:
An immutable set of Questions, optional Exhibits, timing rules, and a Pass Threshold loaded for practice. Official Exams carry an **Official** badge, sync live display titles and default durations from the Cloudflare database (falling back to bundled metadata when offline), and are ordered within each Subject by title progression indicators (Final through Level 1 and Sample).
_Avoid_: Paper, mock test, quiz, exam JSON

**Custom Exam**:
An Exam imported by a named contributor via **+ Add Exam**, tagged with `Added by <Name>`, and shared with all users alongside the bundled CA Exams (moderated and optionally promoted to **Official** status by the administrator).
_Avoid_: Uploaded exam, user paper

**Subject**:
The academic discipline assigned to an Exam or Question (such as Accounting, Business, Technology & Finance, or Information Technology), used for alphabetical category filters on the Exams page and score breakdowns.
_Avoid_: Topic, module, course

**Section**:
A structural grouping inside an Exam (such as Section A: Scenario or Section B: Short Questions) that organizes Questions and summarizes performance by part.
_Avoid_: Unit, category, block

**Question**:
A single assessable prompt carrying a Marks weight, optional Exhibits or Financial Tables, an optional post-submission rationale, and one of six interactive formats: Single-Choice, Multiple-Response, Multi-Part, Select-Blank, Numeric Entry, or Scenario.
_Avoid_: Item, problem, task

**Single-Choice**:
A Question format where the candidate selects one Option from two to five choices.
_Avoid_: Standard MCQ, radio question

**Multiple-Response**:
A Question format with two to six Options where the candidate selects a fixed required number of correct choices.
_Avoid_: Multi-select, checkbox question

**Multi-Part**:
A Question composed of multiple independently graded Sub-parts sharing a single prompt and Marks budget.
_Avoid_: Composite question, grouped item

**Select-Blank**:
A Question or Sub-part containing inline Blanks filled by selecting from per-blank Option dropdowns.
_Avoid_: Cloze item, fill-in-the-blank

**Numeric Entry**:
A Question or Sub-part where the candidate types a plain number (with optional tolerance and unit labels) rather than choosing from Options.
_Avoid_: Free-text number, calculation box

**Scenario**:
A long-form case Question pairing reference Exhibits with an interactive Pro-forma Statement whose lines are graded independently.
_Avoid_: Case study, simulation, spreadsheet task

**Option**:
One selectable answer choice within a Single-Choice, Multiple-Response, or Select-Blank prompt, labeled with Latin letters (`a–f`).
_Avoid_: Choice, alternative, distractor

**Sub-part**:
An individual Single-Choice, Select-Blank, or Numeric Entry item nested inside a Multi-Part Question.
_Avoid_: Sub-question, child item

**Blank**:
A named placeholder inside a Select-Blank prompt paired with its own Option list and single correct choice.
_Avoid_: Gap, slot, token

**Exhibit**:
A reference artifact—such as financial statements, background narrative, or additional information notes—displayed alongside one or more Questions.
_Avoid_: Passage, stimulus, attachment

**Financial Table**:
A structured accounting schedule with explicit column headers and typed rows (headings, line items, subtotals, and totals) rendered with accounting indentation and ruling.
_Avoid_: Markdown table, grid, HTML table

**Pro-forma Statement**:
An interactive financial statement template inside a Scenario Question containing read-only headers and independently graded numeric, subtotal, total, or dropdown rows.
_Avoid_: Worksheet, spreadsheet, answer template

## Attempt & Navigation

**Attempt**:
A single timed sitting of an Exam with its own active duration (capped at **120 minutes maximum**) and Pass Threshold overrides, Answers, Flags, Deadline, and final Score.
_Avoid_: Session, run, active exam

**Retry Attempt**:
A focused Attempt built from only the wrong, partially correct, and unanswered Questions of a completed Attempt, preloaded with a proportionally suggested duration editable before starting.
_Avoid_: Practice drill, error retake

**Answer**:
The candidate's current selection, chosen Blanks, numeric value, or Pro-forma Statement entries for a Question during an Attempt, which may be cleared before submission.
_Avoid_: Response, submission, input

**Flag**:
A reversible review marker placed on a Question during an Attempt so the candidate can revisit it before submitting.
_Avoid_: Bookmark, pin, mark for review

**Deadline**:
The wall-clock instant at which an active Attempt expires and is automatically submitted.
_Avoid_: Remaining time, countdown, timer budget

**Answer Isolation**:
The guarantee that correct answers, tolerances, and post-submission rationales are stripped before an Attempt begins and never revealed while it is in progress.
_Avoid_: Anti-cheat, answer hiding

## Scoring & Review

**Marks**:
The maximum credit assigned to a Question, Sub-part, Blank, or Pro-forma Statement line.
_Avoid_: Points, weight

**Partial Credit**:
Pro-rata Marks awarded when a candidate answers some—but not all—Multiple-Response selections, Blanks, Sub-parts, or Pro-forma Statement lines correctly.
_Avoid_: Split points, fractional credit

**Score**:
The total Marks earned across an Attempt together with the resulting percentage of total Marks.
_Avoid_: Net score, grade, raw count

**Pass Threshold**:
The minimum Score percentage required to pass an Attempt (default `50%`).
_Avoid_: Passing grade, cutoff, pass mark

**Accuracy**:
The percentage of Marks earned out of the maximum Marks of attempted Questions, undefined when zero Questions have been attempted.
_Avoid_: Hit rate, score percentage

**History Entry**:
A completed Attempt preserved locally alongside its full Exam snapshot so the candidate can reopen its detailed review or launch a fresh Attempt from it.
_Avoid_: Past result, log, archive record

**Leaderboard**:
The 7-course live ranking view hosted on Cloudflare that ranks each named candidate's cumulative best qualifying server-graded Marks (**33%+** per exam, validated via one-time attempt tokens) across official and administrator-promoted exams per ICAB course, alongside per-exam drill-downs and standalone rankings for shared Custom Exams.
_Avoid_: Global scoreboard, public spreadsheet

**Extraction Prompt**:
The built-in instruction template inside **Add Exam**—offered in two modes (**Without Answers** with AI-generated answers, and **With Answers** for official keys/solutions), paired with an in-modal **How it works** guide—that a candidate copies into Google Gemini to convert ICAB exam PDFs or curate ICAEW/Kaplan/BPP question banks into an ICAB Syllabus 2025–aligned Custom Exam (Priority 1 downloadable `.json` file, Priority 2 plain JSON text fallback).
_Avoid_: Converter prompt, PDF prompt

**Selection Lookup**:
The post-submission review popover that resolves selected or hovered terms using in-question acronym expansion, the offline CA/ICAB glossary, online dictionary/Wikipedia summaries, and contextual Google Search fallback.
_Avoid_: Tooltip dictionary, inline search popup
