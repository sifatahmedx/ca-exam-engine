const SHARED_SCHEMA_AND_RULES = `OUTPUT FORMAT
Return ONLY a single valid JSON object (no commentary, no markdown code fences before or after). Follow this exact top-level schema:

{
  "examTitle": "ICAB Accounting Sample Paper",
  "subject": "Accounting",
  "durationMinutes": 60,
  "passPercentage": 50,
  "keyStatus": "__KEY_STATUS_PLACEHOLDER__",
  "exhibits": [
    {
      "id": "ex1",
      "title": "Statement of Financial Position as at 30 June 2020",
      "text": "Optional narrative context.\\nUse \\\\n for paragraph breaks.",
      "tables": [
        {
          "title": "ABC Limited — Statement of Financial Position",
          "subtitle": "As at 30 June 2020",
          "columns": ["Particulars", "2020 (Tk.)", "2019 (Tk.)"],
          "numericColumns": [1, 2],
          "rows": [
            { "kind": "heading", "label": "Non-current assets" },
            { "kind": "line", "label": "Property, plant and equipment", "values": ["3,200,000", "2,850,000"], "indent": 1 },
            { "kind": "total", "label": "Total assets", "values": ["4,500,000", "3,900,000"] }
          ]
        }
      ],
      "notes": [
        "a) Depreciation charged for the year was Tk. 1,100,000."
      ]
    }
  ],
  "questions": [
    {
      "id": 1,
      "subject": "Accounting",
      "section": "Section A: Scenario",
      "marks": 40,
      "kind": "scenario",
      "exhibitIds": ["ex1"],
      "question": "Prepare a statement of cash flows for ABC Limited for the year ended 30 June 2020 in accordance with IAS 7.",
      "proForma": {
        "title": "Statement of Cash Flows",
        "subtitle": "For the year ended 30 June 2020",
        "valueColumnHeader": "2019-2020 (Tk.)",
        "rows": [
          { "id": "sec_op", "kind": "section-header", "label": "Cash flows from operating activities" },
          { "id": "pbt", "kind": "numeric", "label": "Profit before tax", "correctValue": 756000, "marks": 1, "unitPrefix": "Tk.", "explanation": "Taken from the Statement of Profit or Loss." },
          { "id": "inv_inc", "kind": "numeric", "label": "Investment income", "correctValue": -55000, "marks": 1, "unitPrefix": "Tk." },
          { "id": "cash_ops", "kind": "subtotal", "label": "Cash generated from operations", "correctValue": 2010000, "marks": 1, "unitPrefix": "Tk." },
          { "id": "net_op", "kind": "total", "label": "Net cash flows from operating activities", "correctValue": 1827000, "marks": 1, "unitPrefix": "Tk." }
        ]
      }
    },
    {
      "id": 2,
      "subject": "Accounting",
      "section": "Section B: Short Questions",
      "marks": 2.5,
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
      "marks": 2.5,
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
      "marks": 2.5,
      "kind": "numeric",
      "question": "Calculate the closing balance of trade receivables as at 30 June 2020.",
      "correctValue": 330000,
      "tolerance": 0,
      "unitPrefix": "Tk.",
      "explanation": "Opening balance plus credit sales minus cash received and irrecoverable debts written off."
    },
    {
      "id": 6,
      "subject": "Accounting",
      "section": "Section B: Short Questions",
      "marks": 2.5,
      "kind": "multi-part",
      "question": "Determine whether each of the following statements regarding bank reconciliations is True or False.",
      "parts": [
        {
          "id": "a",
          "label": "Unpresented cheques are deducted from the bank statement balance.",
          "kind": "single-choice",
          "options": ["True", "False"],
          "correctIndex": 0,
          "marks": 1.25
        },
        {
          "id": "b",
          "label": "Bank charges omitted from the cash book require an adjustment to the bank statement.",
          "kind": "single-choice",
          "options": ["True", "False"],
          "correctIndex": 1,
          "marks": 1.25
        }
      ]
    }
  ]
}

SCHEMA & STRICT RULES
1. TOP-LEVEL EXAM FIELDS:
   - "examTitle": non-empty string.
   - "subject": optional canonical CA subject (e.g., "Accounting", "Business, Technology & Finance", "Information Technology", "Assurance", "Law", "Management Information", "Principles of Taxation").
   - "durationMinutes": positive number (default 60; adjust if the paper specifies another duration).
   - "passPercentage": number 0–100 (default 50).
   - "keyStatus": __KEY_STATUS_RULE__
   - "exhibits": optional array of Exhibit objects { id, title?, text?, tables?, notes? }.
   - "questions": non-empty array with unique sequential integer "id" values (1, 2, 3, ...).

2. COMMON QUESTION FIELDS:
   - Every question requires: "id", "subject", "marks" (positive number; defaults to 1 if omitted), "kind", and "question".
   - Include "section" (e.g., "Section A: Scenario", "Section B: Short Questions") whenever the PDF divides questions into sections.
   - Reference shared exhibits via "exhibitId" (single string) or "exhibitIds" (string array) matching an entry in top-level "exhibits[]". Do NOT duplicate a multi-question exhibit inside each question.
   - Standalone tables belonging to a single question go in that question's "tables" array.

3. ALL SIX QUESTION KINDS:
   - "single-choice": "options" (2 to 5 strings) and 0-based integer "correctIndex". Use this for True/False or Correct/Incorrect single items too (options: ["True", "False"]).
   - "multiple-response": "options" (2 to 6 strings) and "correctIndices" (array of >= 2 unique 0-based integers). Use whenever the prompt asks to "Select TWO", "Which THREE...", or clearly requires multiple selections.
   - "select-blank": "template" containing {{id}} placeholders + "blanks" array of { id, options, correctIndex }. Every {{id}} in "template" must match a blank's "id". CRITICAL: If the PDF shows a fill-in-the-blank question WITHOUT printed dropdown choices, create a 4-option word bank (1 exact answer + 3 plausible accounting/domain distractors) for each blank.
   - "numeric": "correctValue" (plain JSON number), optional "tolerance" (default 0), optional "unitPrefix" (e.g. "Tk.", "£"), optional "unitSuffix" (e.g. "%", "days").
   - "multi-part": "parts" array of SubPart objects, each with "id", optional "label", "kind" ("single-choice" | "select-blank" | "numeric"), optional "marks", optional "explanation", plus the matching kind fields ("options" + "correctIndex", or "template" + "blanks", or "correctValue" + optional "tolerance"/"unitPrefix"/"unitSuffix").
   - "scenario": "proForma" object { title, subtitle?, valueColumnHeader?, rows: ProFormaRow[] }. Supported ProFormaRow kinds:
     * "section-header": { id, kind: "section-header", label, indent? }
     * "note": { id, kind: "note", label, value?, indent? }
     * "numeric" | "subtotal" | "total": { id, kind, label, indent?, correctValue, tolerance?, marks?, unitPrefix?, unitSuffix?, explanation? }
     * "dropdown": { id, kind: "dropdown", label, indent?, options, correctIndex, marks?, explanation? }
     * "dropdown-numeric": { id, kind: "dropdown-numeric", label, indent?, options, correctIndex, correctValue, tolerance?, marks?, unitPrefix?, unitSuffix?, explanation? }
     IMPORTANT FOR PRO-FORMA STATEMENTS: Every subtotal and total line MUST be an interactive graded row (kind: "subtotal" or "total" with its own correctValue and marks)—there is no auto-summing spreadsheet.

4. STRUCTURED FINANCIAL TABLES (NO MARKDOWN OR HTML TABLES):
   - NEVER use Markdown pipe tables (| col | col |) or HTML <table> tags.
   - Represent all financial statements, trial balances, and schedules as FinancialTable objects:
     { id?, title?, subtitle?, columns: string[] (>= 2 columns), numericColumns?: number[], rows: FinancialTableRow[] }
   - Each FinancialTableRow has { label: string, values?: string[], kind?: "heading" | "line" | "subtotal" | "total", indent?: 0 | 1 | 2 }.
   - Heading rows omit "values"; every non-heading row MUST have "values" with length === columns.length - 1.

5. STRICT NUMERIC VALUES:
   - Every "correctValue" (in numeric questions, numeric sub-parts, and proForma rows) MUST be a plain JSON number (e.g., 220000, -55000, 12.5).
   - Use a leading minus sign (-) for negatives/outflows/deductions; NEVER use parentheses like "(55,000)", commas like "220,000", currency prefixes like "Tk.", or strings.

6. INLINE MARKUP (NO RAW HTML):
   - Use __underline__ for underlined words/phrases, **bold** for bold, *italic* for italic, and \\n for line/paragraph breaks.
   - NEVER output raw HTML tags such as <u>, <b>, <i>, <br>, or <table>.

7. OPTIONS & PREFIX STRIPPING:
   - Strip all leading option prefixes such as "a) ", "b. ", "(A) ", "1) ", "i. " from every option string.
   - Double-check every 0-based "correctIndex" and "correctIndices" against the options array.

8. EXPLANATIONS & FINAL SELF-CHECK:
   - Include "explanation" when a rationale or working exists (strip leading labels like "Explanation:" or "Solution:").
   - Verify valid JSON syntax, no trailing commas, non-empty examTitle, positive durationMinutes, 0 <= passPercentage <= 100, unique sequential question ids, total marks match the paper, and every exhibitId / exhibitIds / {{id}} blank reference resolves cleanly.`;

export const EXTRACTION_PROMPT_AI_ANSWERS = `You are using Google Gemini to convert a Chartered Accountancy (CA / ICAB / ICAEW Certificate Level) question paper PDF (which does NOT include an official answer key) into a strictly valid Exam JSON file for CA Exam Engine.

ANSWER GENERATION INSTRUCTIONS (NO ANSWER SHEET PROVIDED)
- Extract every question, exhibit, financial table, and pro-forma statement accurately from the attached question paper PDF.
- Carefully solve and verify each answer yourself using authoritative ICAB Certificate Level / IFRS / IAS / ISA / Bangladesh tax and company law principles.
- Provide a concise, accurate "explanation" for every solved question showing the key working or rule.
- ALWAYS set "keyStatus": "unofficial-ai" in the top-level JSON so results are flagged as AI-generated on the solution page.

${SHARED_SCHEMA_AND_RULES.replace('__KEY_STATUS_PLACEHOLDER__', 'unofficial-ai').replace(
  '__KEY_STATUS_RULE__',
  'MUST be "unofficial-ai" because answers are solved/generated by Gemini without an official answer sheet.',
)}`;

export const EXTRACTION_PROMPT_WITH_ANSWERS = `You are using Google Gemini to convert a Chartered Accountancy (CA / ICAB / ICAEW Certificate Level) question paper PDF AND its official answer sheet / marking key into a strictly valid Exam JSON file for CA Exam Engine.

ANSWER EXTRACTION INSTRUCTIONS (OFFICIAL ANSWER SHEET PROVIDED)
- Extract every question, exhibit, financial table, and pro-forma statement accurately from the attached question paper.
- Transcribe EVERY correct answer ("correctIndex", "correctIndices", "correctValue") strictly from the provided official answer sheet or marking key—do NOT guess or override answers from the official sheet.
- Include concise step-by-step "explanation" text based on any worked solution in the PDF (or a brief explanation supporting the official key).
- ALWAYS set "keyStatus": "official" in the top-level JSON.

${SHARED_SCHEMA_AND_RULES.replace('__KEY_STATUS_PLACEHOLDER__', 'official').replace(
  '__KEY_STATUS_RULE__',
  'MUST be "official" because the answers are transcribed directly from the provided official answer sheet.',
)}`;

export const EXTRACTION_PROMPT = EXTRACTION_PROMPT_AI_ANSWERS;
