---
status: accepted
---

# Cumulative marks-weighted Course Leaderboard with per-exam rankings and Custom Exam isolation

Each of the 7 ICAB courses supports both a unified **Course Overall** leaderboard and individual **per-exam** leaderboards, computed from each candidate's best qualifying (**33%+**) full server-graded attempt per exam.

## Rules & Decisions

- **Course eligibility**: Both bundled ICAB papers and administrator-promoted Custom Exams carry **Official** badges on the Exams library (with live database-synced titles and default durations falling back to bundled metadata offline) and count toward a course's **Course Overall** leaderboard. Unapproved user-added Custom Exams maintain standalone per-exam leaderboards only (badged as `Custom · Not in Course Overall`). Retry Attempts are excluded from all rankings.
- **Per-exam scoring**: Each student keeps their single best full attempt per exam (meeting at least **33%** of that exam's allocated Marks). Per-exam ties break by higher percentage, higher earned Marks, faster completion time, then earlier submission timestamp.
- **Course Overall aggregation**: A candidate needs at least **1** qualifying official exam in the course to appear. Course Overall sums each candidate's best earned Marks across distinct official exams in that course out of the combined total Marks of all official exams in that course (weighting fuller papers by their actual Marks), displaying total Marks alongside exams completed and attempted average percentage.
- **Course Overall tie-breakers**: Ties in cumulative earned Marks break by higher attempted average percentage ($\sum \text{bestEarnedMarks} \div \sum \text{attemptedExamMarks}$), then faster total completion time across those best attempts, then earlier timestamp reaching the score.
- **Promotion carry-over**: Because per-exam best qualifying scores are stored as the single source of truth and Course Overall is derived from them, promoting a shared Custom Exam to official status automatically includes its existing verified scores in Course Overall (and un-approving removes them).

## Considered Options

- **Mean percentage of attempted exams**: Simple to display, but allows a single lucky paper to outrank several strong papers and penalizes candidates whose average dips on harder papers.
- **Equal weighting per exam**: Treats 50-mark and 100-mark papers identically regardless of syllabus weight.
- **Automatic Course Overall inclusion for all Custom Exams**: Allows unmoderated or trivial uploads to inflate course rankings.

## Consequences

- Attempting additional official exams in a course can only maintain or improve a candidate's **Course Overall** Marks and rank.
- Adding a new official exam to a course updates the cumulative Marks denominator (`earned / total`) without misrepresenting the candidate's attempted average percentage.
- Community-added Custom Exams remain competitive via standalone per-exam rankings without distorting official course standings.
