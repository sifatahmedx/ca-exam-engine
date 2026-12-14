---
status: accepted
---

# Pro-rata Partial Credit, selection-capped Multiple-Response, strict numeric input, and manually graded Pro-forma boxes

We award pro-rata Partial Credit across all multi-item formats (`multiple-response`, `select-blank`, `multi-part`, and `scenario` Pro-forma rows), cap `multiple-response` UI selection to the required answer count ("Select N"), enforce strict plain-number input (digits, optional decimal point, and leading `-` only; rejecting commas, parentheses, and currency symbols with inline hints), and grade every Pro-forma `subtotal` and `total` box independently without auto-summing spreadsheet formulas.

## Considered Options

- **All-or-nothing scoring and auto-summing Pro-forma spreadsheets (matching ICAEW/ICAB computer-based exam behavior)**: Mirrors live exam software mechanics, but one arithmetic slip in an early line cascades into zero credit for subtotals, totals, or an entire multi-part Question, hiding which steps the candidate actually understood.
- **Permissive numeric parsing accepting commas, currency symbols, and `(123)` parentheses**: Convenient for free-form entry, but hides formatting ambiguities across currencies (`Tk.`, `£`, `$`) and parenthetical negatives when candidates practice strict numeric hygiene.

## Consequences

- This deliberately diverges from official ICAEW/ICAB all-or-nothing rules and auto-summing spreadsheets to maximize granular diagnostic feedback during practice; future engineers must not "fix" `subtotal`/`total` rows into derived read-only formulas or remove pro-rata scoring.
- Capping `multiple-response` selections at `requiredSelections` (`correctIndices.length`) prevents candidates from ticking every option to game pro-rata scoring while preserving Answer Isolation (`correctIndices` never reaches the active Attempt).
- Strict `parseStrictNumeric` validation turns malformed entries (`1,200`, `(55000)`, `Tk. 500`) into immediate, actionable inline feedback without altering stored raw input until valid.
