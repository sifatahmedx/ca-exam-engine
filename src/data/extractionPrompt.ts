const SHARED_SCHEMA_AND_RULES = `OUTPUT FORMAT
Return ONLY a single valid JSON object (no commentary, no markdown code fences before or after). Follow this exact top-level schema:

{
  "examTitle": "ICAB Accounting Sample Paper",
  "subject": "Accounting",
  "durationMinutes": 90,
  "passPercentage": 50,
  "keyStatus": "__KEY_STATUS_PLACEHOLDER__",
  "exhibits": [
    {
      "id": "ex1",
      "title": "Trial Balance as at 30 June 2024",
      "text": "Optional narrative context.\\nUse \\\\n for paragraph breaks.",
      "tables": [
        {
          "title": "ABC Limited — Trial Balance / Financial Statement",
          "subtitle": "As at 30 June 2024",
          "columns": ["Particulars", "Dr (Tk.)", "Cr (Tk.)"],
          "numericColumns": [1, 2],
          "rows": [
            { "kind": "heading", "label": "Revenue & Assets" },
            { "kind": "line", "label": "Property, plant and equipment", "values": ["3,200,000", ""], "indent": 1 },
            { "kind": "total", "label": "Total", "values": ["4,500,000", "4,500,000"] }
          ]
        }
      ],
      "notes": [
        "1. Closing inventory at 30 June 2024 was valued at Tk. 420,000."
      ]
    }
  ],
  "questions": [
    {
      "id": 1,
      "subject": "Accounting",
      "section": "Section A: Scenario",
      "marks": 20,
      "kind": "scenario",
      "exhibitIds": ["ex1"],
      "question": "Prepare the financial statement(s) / schedule required for ABC Limited for the year ended 30 June 2024. Enter negatives with a minus sign (-), and fill every subtotal and total.",
      "proForma": {
        "title": "Statement of Profit or Loss / Financial Position (or any required schedule)",
        "subtitle": "For the year ended / as at 30 June 2024",
        "valueColumnHeader": "Amount (Tk.)",
        "rows": [
          { "id": "sec_pl", "kind": "section-header", "label": "Statement of Profit or Loss" },
          { "id": "rev", "kind": "numeric", "label": "Revenue", "correctValue": 2400000, "marks": 1, "unitPrefix": "Tk.", "explanation": "Adjusted revenue from trial balance and notes." },
          { "id": "cos", "kind": "numeric", "label": "Cost of sales", "correctValue": -1450000, "marks": 2, "unitPrefix": "Tk." },
          { "id": "gp", "kind": "subtotal", "label": "Gross profit", "correctValue": 950000, "marks": 1, "unitPrefix": "Tk." },
          { "id": "adj_item", "kind": "dropdown-numeric", "label": "Adjustment item", "options": ["Add", "Less"], "correctIndex": 1, "correctValue": 55000, "marks": 1, "unitPrefix": "Tk." },
          { "id": "net_profit", "kind": "total", "label": "Profit for the year", "correctValue": 420000, "marks": 1, "unitPrefix": "Tk." }
        ]
      }
    },
    {
      "id": 2,
      "subject": "Accounting",
      "section": "Section B: Short Questions",
      "marks": 2,
      "kind": "single-choice",
      "question": "Which accounting concept requires revenue to be recognised when earned rather than when cash is received?",
      "options": ["Accruals concept", "Going concern concept", "Prudence concept", "Consistency concept"],
      "correctIndex": 0,
      "explanation": "Under the accruals basis, transactions are recognised when they occur rather than when cash is received or paid."
    },
    {
      "id": 3,
      "subject": "Business, Technology & Finance",
      "section": "Section B: Short Questions",
      "marks": 2,
      "kind": "multiple-response",
      "question": "Which **two** of the following are external stakeholders of a company?",
      "options": ["Suppliers", "Board of directors", "Employees", "Tax authorities"],
      "correctIndices": [0, 3],
      "explanation": "Suppliers and tax authorities are external to the organisation, whereas directors and employees are internal stakeholders."
    },
    {
      "id": 4,
      "subject": "Accounting",
      "section": "Section B: Short Questions",
      "marks": 2,
      "kind": "select-blank",
      "question": "Complete the statement on inventory valuation under IAS 2.",
      "template": "Inventories shall be measured at the {{b1}} of cost and {{b2}}.",
      "blanks": [
        { "id": "b1", "options": ["lower", "higher", "average", "replacement"], "correctIndex": 0 },
        { "id": "b2", "options": ["net realisable value", "historical cost", "fair value less tax", "nominal value"], "correctIndex": 0 }
      ],
      "explanation": "IAS 2 requires inventories to be measured at the lower of cost and net realisable value."
    },
    {
      "id": 5,
      "subject": "Accounting",
      "section": "Section B: Short Questions",
      "marks": 2,
      "kind": "numeric",
      "question": "Calculate the closing balance of trade receivables as at 30 June 2024.",
      "correctValue": 330000,
      "tolerance": 0,
      "unitPrefix": "Tk.",
      "explanation": "Opening balance plus credit sales minus cash received and irrecoverable debts written off."
    },
    {
      "id": 6,
      "subject": "Accounting",
      "section": "Section B: Short Questions",
      "marks": 2,
      "kind": "multi-part",
      "question": "Determine whether each of the following statements regarding bank reconciliations is True or False.",
      "parts": [
        {
          "id": "a",
          "label": "Unpresented cheques are deducted from the bank statement balance.",
          "kind": "single-choice",
          "options": ["True", "False"],
          "correctIndex": 0,
          "marks": 1
        },
        {
          "id": "b",
          "label": "Bank charges omitted from the cash book require an adjustment to the bank statement.",
          "kind": "single-choice",
          "options": ["True", "False"],
          "correctIndex": 1,
          "marks": 1
        }
      ]
    }
  ]
}

ICAB CERTIFICATE LEVEL PATTERNS & MARKS
1. Canonical subjects: "Accounting", "Assurance", "Business, Technology & Finance", "Information Technology", "Law", "Management Information", "Principles of Taxation".
2. Timing & Pass Mark:
   - "durationMinutes": use 90 by default (or the paper's printed duration if explicitly specified).
   - "passPercentage": 50.
3. Marks Allocation (preserve exact printed marks whenever shown; otherwise apply ICAB Certificate Level structure):
   - Accounting: typically 1 long situational question ("Section A: Scenario", usually 20–40 marks) followed by 24–40+ short questions ("Section B: Short Questions"), totaling 100 marks. Divide remaining marks evenly across the short questions (e.g., 40 short Qs sharing 80 marks = 2 marks each; 40 sharing 60 = 1.5 each; 24 sharing 60 = 2.5 each).
   - Management Information: typically 1 situational question ("Section A: Scenario", 20 marks) + short questions ("Section B: Short Questions", 80 marks) totaling 100 marks.
   - Information Technology: 50 marks total (typically 50 × 1 mark).
   - Assurance / Business, Technology & Finance / Law / Principles of Taxation: 100 marks total (e.g., 50 × 2 marks, or computational cases + objective questions totaling 100; if an extract has fewer items such as 47, use clean integer marks like 2 each).

FLEXIBLE SITUATIONAL / FINANCIAL STATEMENT MODELING (ANY STATEMENT STRUCTURE)
Do NOT assume every situational question is a Cash Flow Statement. Model whatever financial statement(s) or schedule(s) the exam asks for—including:
- Statement of Profit or Loss (and Other Comprehensive Income)
- Statement of Financial Position (Balance Sheet)
- Statement of Cash Flows (IAS 7)
- Statement of Changes in Equity
- Combined Income Statement & Balance Sheet / Budgeted Statements
- Manufacturing / Cost Statement, Bank Reconciliation, Control Accounts (Receivables/Payables), Suspense & Error Correction, Partnership Appropriation Account, or Incomplete Records / Single-Entry Schedules.

For any situational question ("kind": "scenario"):
- Put all trial balances, given financial tables, extracts, and additional information notes into "exhibits" (using FinancialTable objects and "notes[]")—never omit any working note.
- Build the complete answer structure in "proForma.rows" matching the paper's layout:
  * "section-header": { id, kind: "section-header", label, indent? } — use this to separate multiple statements (e.g., Revenue / Operating Expenses / Non-current assets / Equity & Liabilities) cleanly inside one Scenario.
  * "note": { id, kind: "note", label, value?, indent? } — read-only given lines.
  * "numeric" | "subtotal" | "total": { id, kind, label, indent?, correctValue, tolerance?, marks?, unitPrefix?, unitSuffix?, explanation? } — assign explicit "marks" to every interactive row so their sum equals the scenario question's "marks".
  * "dropdown": { id, kind: "dropdown", label, indent?, options, correctIndex, marks?, explanation? } — classification/treatment pickers.
  * "dropdown-numeric": { id, kind: "dropdown-numeric", label, indent?, options, correctIndex, correctValue, tolerance?, marks?, unitPrefix?, unitSuffix?, explanation? } — ideal for reconciliations or Add/Less adjustment lines (e.g., options: ["Add", "Less"]).
- Make sign conventions explicit in the scenario "question" text (for example: whether expenses/outflows/deductions should be entered with a leading minus "-" or as positive amounts within their section).
- Every subtotal and total line MUST be an interactive graded row (kind: "subtotal" or "total" with its own correctValue and marks)—there is no auto-summing spreadsheet.

SCHEMA & STRICT RULES
1. TOP-LEVEL EXAM FIELDS:
   - "examTitle": non-empty string.
   - "subject": optional canonical CA subject from the list above.
   - "durationMinutes": positive number (default 90).
   - "passPercentage": number 0–100 (default 50).
   - "keyStatus": __KEY_STATUS_RULE__
   - "exhibits": optional array of Exhibit objects { id, title?, text?, tables?, notes? }.
   - "questions": non-empty array with unique sequential integer "id" values (1, 2, 3, ...), even if Section B restarts numbering from 1 in the PDF.

2. COMMON QUESTION FIELDS:
   - Every question requires: "id", "subject", "marks" (positive number; defaults to 1 if omitted), "kind", and "question".
   - Include "section" (e.g., "Section A: Scenario", "Section B: Short Questions") whenever the PDF divides questions into sections.
   - Reference shared exhibits via "exhibitId" or "exhibitIds" matching top-level "exhibits[]". Do NOT duplicate multi-question exhibits inside each question.
   - Standalone tables belonging to a single question go inside that question's "tables" array.

3. ALL SIX QUESTION KINDS:
   - "single-choice": "options" (2 to 5 strings) and 0-based integer "correctIndex". Use for True/False too (options: ["True", "False"]).
   - "multiple-response": "options" (2 to 6 strings) and "correctIndices" (array of >= 2 unique 0-based integers) whenever the prompt asks to select TWO, THREE, etc.
   - "select-blank": "template" containing {{id}} placeholders + "blanks" array of { id, options, correctIndex }. If no word bank is printed, provide 4 plausible choices (1 exact + 3 distractors) per blank.
   - "numeric": "correctValue" (plain JSON number), optional "tolerance" (default 0), optional "unitPrefix", optional "unitSuffix".
   - "multi-part": "parts" array of SubPart objects ({ id, label?, kind: "single-choice" | "select-blank" | "numeric", marks?, explanation?, ...kindFields }).
   - "scenario": "proForma" object { title, subtitle?, valueColumnHeader?, rows: ProFormaRow[] }.

4. STRUCTURED FINANCIAL TABLES (NO MARKDOWN OR HTML TABLES):
   - NEVER use Markdown pipe tables (| col | col |) or HTML <table> tags.
   - Represent all financial tables as FinancialTable objects:
     { id?, title?, subtitle?, columns: string[] (>= 2 columns), numericColumns?: number[], rows: FinancialTableRow[] }
   - Heading rows omit "values"; every non-heading row MUST have "values" with length === columns.length - 1.

5. STRICT NUMERIC VALUES:
   - Every "correctValue" MUST be a plain JSON number (e.g., 220000, -55000, 12.5).
   - Use a leading minus sign (-) for negatives; NEVER output parentheses "(55,000)", commas "220,000", currency text, or quoted number strings.

6. INLINE MARKUP (NO RAW HTML):
   - Use __underline__ for underlined words, **bold** for bold, *italic* for italic, and \\n for line breaks.
   - NEVER output raw HTML tags (<u>, <b>, <i>, <br>, <table>).

7. OPTIONS & PREFIX STRIPPING:
   - Strip leading labels like "a) ", "b. ", "(A) ", "1) ", "i. " from every option string.
   - Double-check every 0-based "correctIndex" and "correctIndices" against the stripped options array.

8. FINAL SELF-CHECK:
   - Confirm valid JSON syntax (no trailing commas), sequential question ids, proForma row marks sum to scenario marks, accounting statements balance cleanly, and every exhibitId / {{id}} blank resolves.`;

export const EXTRACTION_PROMPT_AI_ANSWERS = `You are using Google Gemini to convert an ICAB Certificate Level exam PDF (question paper only — no answer key attached) into a strictly valid Exam JSON file for CA Exam Engine.

ANSWER GENERATION INSTRUCTIONS (QUESTION PAPER ONLY)
- Extract the situational question (if any) and every short question accurately without skipping items or misnumbering across Section A and Section B.
- Carefully solve and verify every answer using authoritative ICAB Certificate Level / IFRS / IAS / ISA / Bangladesh tax and company law standards.
- For accounting situational statements, verify your arithmetic and double-entry checks (Assets = Equity + Liabilities, Profit before tax reconciliations, Cash Flow net change = Closing Cash - Opening Cash).
- Include a concise "explanation" showing the working or standard/rule for every solved question and pro-forma row.
- ALWAYS set "keyStatus": "unofficial-ai" in the top-level JSON.

${SHARED_SCHEMA_AND_RULES.replace('__KEY_STATUS_PLACEHOLDER__', 'unofficial-ai').replace(
  '__KEY_STATUS_RULE__',
  'MUST be "unofficial-ai" because answers are solved/generated by Gemini without an official answer sheet.',
)}`;

export const EXTRACTION_PROMPT_WITH_ANSWERS = `You are using Google Gemini to convert an ICAB Certificate Level exam PDF AND its official answers (attached as a separate answer sheet/photo, included at the end of the PDF, pasted as text, or marked/highlighted on the paper) into a strictly valid Exam JSON file for CA Exam Engine.

OFFICIAL ANSWER EXTRACTION INSTRUCTIONS
- Extract the situational question (if any) and every short question accurately, even if Section B restarts question numbering from 1.
- Match and transcribe EVERY answer ("correctIndex", "correctIndices", "correctValue", and every interactive scenario row's "correctValue") strictly from the provided official answer sheet or marked answers—do NOT guess or override official figures.
- If a paper includes both Section A (Scenario) and Section B (Short Questions), carefully align each official answer block with its corresponding JSON question id.
- Include concise step-by-step "explanation" text from the official solution if present (or a brief supporting working consistent with the official answer).
- ALWAYS set "keyStatus": "official" in the top-level JSON.

${SHARED_SCHEMA_AND_RULES.replace('__KEY_STATUS_PLACEHOLDER__', 'official').replace(
  '__KEY_STATUS_RULE__',
  'MUST be "official" because the answers are transcribed directly from the provided official answer sheet.',
)}`;

export const EXTRACTION_PROMPT = EXTRACTION_PROMPT_AI_ANSWERS;
