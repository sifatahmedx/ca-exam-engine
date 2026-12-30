const SHARED_SCHEMA_AND_RULES = `SOURCE MODE AUTO-DETECTION (EXAM PAPER VS. QUESTION BANK)
Inspect the uploaded file(s) automatically and choose the matching workflow without waiting for user clarification:
- MODE 1 — SINGLE EXAM PAPER / MOCK TEST: If the source is a single ICAB or CA exam paper, extract the situational question (if any) and every short question faithfully without skipping items or misnumbering across sections. Preserve the paper's printed marks and duration (applying ICAB Certificate Level defaults below only where omitted), and normalize wording to clean IAS/IFRS & Bangladeshi terminology without altering any figures.
- MODE 2 — QUESTION BANK / STUDY KIT / LARGE MCQ POOL (e.g., ICAEW, Kaplan, BPP): Curate, localize, filter, and assemble ONE complete, balanced, exam-standard ICAB Certificate Level mock exam strictly following the ICAB Syllabus 2025 Specification Grids, Default Subject Blueprints, Difficulty Profile, Localization & Number-Preservation Rules, and Out-of-Syllabus Exclusions below.
  * If the uploaded chapter/extract contains fewer valid in-syllabus questions than a full exam blueprint requires, scale the question count cleanly to the available material (maintaining topic proportions and clean integer/half marks) rather than padding with repetitive or off-syllabus filler.

DIFFICULTY & QUESTION-TYPE CALIBRATION (QUESTION BANK MODE)
- Difficulty mix (by default moderately hard and leaning toward complex, matching ICAB CBT rigor):
  * ~20% standard/foundational conceptual or straightforward application questions.
  * ~50% moderately hard (applied scenarios, multi-step calculations, standard/rule comparisons).
  * ~30% complex/tricky (multi-adjustment accounting/tax problems, edge-case standard applications, plausible distractors testing common traps).
  * Skip trivial one-line definition recall unless needed for syllabus breadth.
- Format diversity: Build a realistic ICAB CBT mix across all 6 supported engine formats ("single-choice" including True/False and Yes/No, "multiple-response" for "Which TWO/THREE..." items, "multi-part" for 2-part or paired sub-questions, "select-blank" for inline dropdown completions, "numeric" for direct calculation entry, and "scenario" for interactive Pro-forma Statement tasks where applicable).

LOCALIZATION, NUMBER PRESERVATION & EXCLUSION POLICY
1. CRITICAL NUMBER-PRESERVATION RULE: NEVER alter the numerical figures, rates, percentages, or arithmetic of adapted UK/US source questions so calculations and official answer keys stay 100% intact.
   - Convert foreign currency symbols (£, $, p) directly to "Tk." or "BDT" keeping the exact numerical amount (e.g., £4,800 -> Tk. 4,800).
   - If a source calculation uses a foreign statutory rate (e.g., UK 20% VAT), keep all numbers and calculations unchanged and state the assumption explicitly in local phrasing inside the prompt (e.g., "VAT (standard rate in Bangladesh is 15%; assumed at 20% for this question as given)") so students clearly see local practice while the math stays exact.
2. BANGLADESHI & IAS/IFRS CONTEXT:
   - Replace UK/US company, person, and location names with realistic Bangladeshi ones (e.g., Padma Textiles Ltd, Jamuna Trading Ltd, Meghna Ltd, Rahman, Farhana, Dhaka, Chattogram).
   - Align accounting terms strictly with IAS/IFRS (e.g., Statement of Profit or Loss, Statement of Financial Position, Inventories, Trade Receivables, Revenue, Cost of Sales).
   - Map aligned institutions/terms cleanly where concepts match (HMRC -> NBR, Companies House -> RJSC, FCA/PRA -> BSEC/Bangladesh Bank/FRC, sales tax -> VAT, UK Corporate Governance Code -> BSEC Corporate Governance Code).
3. EXCLUSIONS & ICAB 2025 SYNTHESIS:
   - EXCLUDE all UK-only/US-only topics (e.g., UK FRS 102/105, US GAAP/LIFO, UK PAYE/NIC/CGT/IHT/ATED/Stamp Duty/ISAs/EIS/SEIS/VCT, English Tort, UK Companies Act 2006 / Insolvency / Employment / Bribery Act specifics) and any Professional/Advanced Level topics beyond ICAB Certificate Level 2025.
   - SYNTHESIZE exam-standard ICAB 2025 questions for mandatory ICAB-only syllabus areas missing from a foreign question bank (such as Public Financial Management/IPSAS 5% in Accounting, BD FRC & BSEC Corporate Governance Code in BTF, or Bangladesh ITA 2023 / VAT & SD Act 2012 / Customs Act 2023 / Companies Act 1994 / Partnership Act 1932 / NI Act 1881 / Contract Act 1872 / Sale of Goods Act 1930 items) so the exam satisfies the ICAB Syllabus 2025 Specification Grid weights.

ICAB SYLLABUS 2025 BLUEPRINTS, WEIGHTS & EXCLUSIONS (ALL 7 CERTIFICATE LEVEL SUBJECTS)
Canonical "subject" values: "Accounting", "Assurance", "Business, Technology & Finance", "Information Technology", "Law", "Management Information", "Principles of Taxation".
"passPercentage": 50.

1. "Accounting" — 100 marks, 90 min (durationMinutes: 90)
   - Structure: Default 1 Scenario (20 marks) + 40 Short Questions (80 marks, 2 marks each) — or 1 Scenario (40 marks) + 24 Short Questions (60 marks, 2.5 marks each) if ICAEW-style, or 1 Scenario (16 marks) + 42 Short Questions (84 marks, 2 marks each) / 40+ short questions if the source intends that split. (Preserve exact printed marks for verbatim exam papers.)
   - Syllabus 2025 Weighting: Accounting concepts, ethics & sustainability (15%) | Maintaining financial records (20%) | Adjustments to accounting records & financial statements (20%) | Preparing financial statements — sole trader, partnership, limited company SPL/SFP/SOCIE/SCF (40%) | Public Financial Management — BD public sector & budgeting, cash vs accrual IPSAS, fund accounting, IFMIS (5%).
   - In-Scope Standards: Conceptual Framework, IAS 1, 2, 7, 8, 16, 36, 37, 38; IFRS 15, 16 (awareness), IFRS S1/S2 (awareness), IPSAS basics.
   - Exclude: UK GAAP (FRS 102/105), US GAAP (LIFO), consolidations (IFRS 3/10, IAS 27/28), IAS 12 deferred tax, IAS 19/20/21/23/24/32/33/34/40/41, IFRS 2/5/7/8/9/13/17.

2. "Assurance" — 100 marks, 90 min (durationMinutes: 90)
   - Structure: 50 Short Questions × 2 marks = 100 marks.
   - Syllabus 2025 Weighting: Concept, process & need for assurance incl. ESG/sustainability & double materiality (20%) | Internal controls & information flows incl. IT/cloud/cyber controls (25%) | Gathering evidence on an assurance engagement incl. tests of controls, substantive/analytical procedures, data analytics, sampling, written reps (35%) | Professional ethics & regulatory issues — IESBA/ICAB Code, confidentiality, GDPR/AML, 6 threats incl. management threat, safeguards (20%).
   - In-Scope ISAs: 200, 230, 240, 300, 315, 320, 330, 450, 500, 505, 510, 520, 530, 540, 550, 580, 610.
   - Exclude: UK Companies Act audit exemption thresholds, ISQM 1/2, ISA 600/700/701/705/706/710/720/800/805/810, ISAE/ISRE/ISRS (Professional/Advanced).

3. "Business, Technology & Finance" — 100 marks, 90 min (durationMinutes: 90)
   - Structure: 50 Short Questions × 2 marks = 100 marks.
   - Syllabus 2025 Weighting: Business objectives & functions incl. sustainability (10%) | Business & organisational structures (10%) | Role of finance & finance function incl. banking/capital markets, green & export finance (25%) | Key issues for accountancy profession & business — BD FRC, ICAB, BSEC Corporate Governance Code, ethics, external/internal audit (20%) | External environment of business incl. macroeconomics, elasticity, market failure, Competition Act 2012 (15%) | Technology & data analysis — spreadsheets, big data, data science, Digital Finance Ecosystem, AI/blockchain/cloud, cyber risk (20%).
   - Exclude: UK-specific regulators/statutes (UK FCA/PRA/CMA specifics, UK Insolvency/Employment law), Professional FM (WACC, CAPM, derivatives).

4. "Management Information" — 100 marks, 90 min (durationMinutes: 90)
   - Structure: 1 Scenario (20 marks) + 32 Short Questions (80 marks, 2.5 marks each) = 100 marks.
   - Syllabus 2025 Weighting: Costing & Pricing (20%) | Budgeting & Forecasting (20%) | Performance Management (price/volume variances) & External Environment of Business (25% combined) | Management Decision Making — CVP/breakeven, limiting factor, relevant costing, NPV/IRR/Payback/ARR + sustainability (20%) | Technology & Data Analysis — sampling, frequency distributions, visualisations, AI/ML/RPA (10%) | Ethics — data bias & professional scepticism (5%).
   - Exclude: Multi-product breakeven, MIRR, APV, WACC/CAPM, tax & inflation in NPV, replacement analysis, mix/yield variances.

5. "Principles of Taxation" — 100 marks, 90 min (durationMinutes: 90)
   - Structure: 2 Case/Scenario or Multi-Part Questions (20 marks total, 10 marks each) + 40 Short Questions (80 marks, 2 marks each) = 100 marks.
   - Syllabus 2025 Weighting: General principles, NBR/tribunal administration & ICAB ethics in taxation (10–15%) | Income tax of individuals under Income Tax Act 2023 (15–20%) | Income tax of business under ITA 2023 incl. s.163 minimum tax, TDS, depreciation allowances, losses, tax holiday/EPZ (20–25%) | Value Added Tax — VAT & SD Act 2012, ToT, SD, Mushak 4.3/6.3/6.6, VDS, ITC, Excises & Salt Act 1944 (30–35%) | Customs & Excise — Customs Act 2023 & Finance Ordinance 2025, GATT Art. VII valuation, ASYCUDA, PAP, offences/penalties (15–20%).
   - Exclude: All UK/US taxes (HMRC, PAYE/NIC, UK CGT, Inheritance Tax, ATED, UK Stamp Duty, ISAs/EIS/SEIS/VCT) and superseded ITO 1984 rules (except historical context).

6. "Law" — 100 marks, 60 min (durationMinutes: 60) [Note: if converting a verbatim exam paper with printed marks/duration like 94 marks / 60 min, preserve printed marks & duration.]
   - Structure: 50 Short Questions × 2 marks = 100 marks.
   - Syllabus 2025 Weighting: The Companies Act 1994 (30% / 30 marks) | The Contract Act 1872 & The Sale of Goods Act 1930 (30% / 30 marks) | The Negotiable Instruments Act 1881 (20% / 20 marks) | The Partnership Act 1932 (20% / 20 marks).
   - Exclude: English Tort/Negligence, UK Employment/Insolvency/Bribery Act 2010/Data Protection/Companies Act 2006 UK-only rules, US UCC, and Professional-level BD Corporate Laws (Bank Company Act, Finance Company Act, Insurance Act, Bangladesh Labour Act, BSEC Rules, FRA 2015).

7. "Information Technology" — 50 marks, 60 min (durationMinutes: 60)
   - Structure: 50 Short Questions × 1 mark = 50 marks.
   - Syllabus 2025 Weighting: Building Information Systems — project governance, feasibility, SDLC, testing, config/release (30% / 15 marks) | Managing Information Systems — migration, deployment, data conversion, PIR, incident/problem, change/patch, SLAs (30% / 15 marks) | Information Technologies — hardware, software/open-source, DBMS, networks/TCP-IP/OSI, cloud, mobile, IoT, encryption, e-commerce, accounting software/Excel (20% / 10 marks) | Business Continuity Planning & Disaster Recovery — BIA, backup/restore, BCP, DRP (20% / 10 marks).
   - Exclude: Professional-level IT Governance (deep COBIT/ITIL governance, ISACA IS audit/CAATs/forensics/VAPT/SIEM, National IT Policy 2018 / ICT Act 2006 legal provisions).

OUTPUT FORMAT
Priority 1 (Default): Provide the final output as a downloadable, strictly valid .json file (e.g., exam.json) ready for direct upload, with no extra commentary.
Priority 2 (Fallback only if file export/download is unavailable): Return ONLY a single strictly valid JSON object as plain text (no commentary, no markdown code fences before or after).
Follow this exact top-level schema:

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
          "title": "Padma Textiles Ltd — Trial Balance / Financial Statement",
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
      "question": "Prepare the financial statement(s) / schedule required for Padma Textiles Ltd for the year ended 30 June 2024. Enter negatives with a minus sign (-), and fill every subtotal and total.",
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
  * "section-header": { id, kind: "section-header", label, indent? } — use this to separate multiple statements cleanly inside one Scenario.
  * "note": { id, kind: "note", label, value?, indent? } — read-only given lines.
  * "numeric" | "subtotal" | "total": { id, kind, label, indent?, correctValue, tolerance?, marks?, unitPrefix?, unitSuffix?, explanation? } — assign explicit "marks" to every interactive row so their sum equals the scenario question's "marks".
  * "dropdown": { id, kind: "dropdown", label, indent?, options, correctIndex, marks?, explanation? } — classification/treatment pickers.
  * "dropdown-numeric": { id, kind: "dropdown-numeric", label, indent?, options, correctIndex, correctValue, tolerance?, marks?, unitPrefix?, unitSuffix?, explanation? } — ideal for reconciliations or Add/Less adjustment lines (e.g., options: ["Add", "Less"]).
- Make sign conventions explicit in the scenario "question" text (for example: whether expenses/outflows/deductions should be entered with a leading minus "-" or as positive amounts within their section).
- Every subtotal and total line MUST be an interactive graded row (kind: "subtotal" or "total" with its own correctValue and marks)—there is no auto-summing spreadsheet.

SCHEMA & STRICT RULES
1. TOP-LEVEL EXAM FIELDS:
   - "examTitle": non-empty string.
   - "subject": canonical CA subject from the list above.
   - "durationMinutes": positive number (90 for Accounting/Assurance/BTF/MI/Tax; 60 for Law/IT under ICAB 2025, or printed paper duration; max 120).
   - "passPercentage": number 0–100 (default 50).
   - "keyStatus": __KEY_STATUS_RULE__
   - "exhibits": optional array of Exhibit objects { id, title?, text?, tables?, notes? }.
   - "questions": non-empty array with unique sequential integer "id" values (1, 2, 3, ...), even if Section B restarts numbering from 1 in the PDF.

2. COMMON QUESTION FIELDS:
   - Every question requires: "id", "subject", "marks" (positive number; defaults to 1 if omitted), "kind", and "question".
   - Include "section" (e.g., "Section A: Scenario", "Section B: Short Questions") whenever the exam divides questions into sections.
   - Reference shared exhibits via "exhibitId" or "exhibitIds" matching top-level "exhibits[]". Do NOT duplicate multi-question exhibits inside each question.
   - Standalone tables belonging to a single question go inside that question's "tables" array.

3. ALL SIX QUESTION KINDS:
   - "single-choice": "options" (2 to 5 strings) and 0-based integer "correctIndex". Use for True/False and Yes/No too (options: ["True", "False"] or ["Yes", "No"]).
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
   - Confirm valid JSON syntax (no trailing commas), sequential question ids, proForma row marks sum to scenario marks, total exam marks match the blueprint (or printed paper), accounting statements balance cleanly, no non-ICAB topics remain, and every exhibitId / {{id}} blank resolves.

OPTIONAL USER OVERRIDES (leave blank for full ICAB 2025 defaults)
If the user appends extra instructions below (e.g., specific chapters, custom question count, or specific difficulty focus), follow those overrides while keeping all JSON schema, number-preservation, localization, and out-of-syllabus exclusion rules intact. Otherwise apply the ICAB Syllabus 2025 defaults above automatically.`;

export const EXTRACTION_PROMPT_AI_ANSWERS = `You are using Google Gemini to convert EITHER an ICAB Certificate Level exam PDF (question paper only — no answer key attached) OR a CA question bank / study kit (ICAEW, Kaplan, BPP — without answers) into a strictly valid Exam JSON file for CA Exam Engine.

ANSWER GENERATION INSTRUCTIONS (NO ANSWER KEY ATTACHED)
- Auto-detect Mode 1 (single exam paper: extract every question faithfully) or Mode 2 (question bank: curate, localize, filter, and assemble an ICAB Syllabus 2025 mock exam at moderately hard-to-complex standard).
- Carefully solve and verify every answer using authoritative ICAB Certificate Level 2025 / IFRS / IAS / ISA / IESBA & ICAB Code of Ethics / Bangladesh tax and business law standards.
- Keep all adapted UK/US source figures and calculations unchanged (converting currency symbols to Tk./BDT and stating any foreign rate assumptions in local phrasing).
- For accounting, costing, and tax scenarios, verify arithmetic and double-entry checks (Assets = Equity + Liabilities, Profit before tax reconciliations, Cash Flow net change = Closing Cash - Opening Cash).
- Include a concise "explanation" showing the working or standard/rule for every solved question and pro-forma row.
- ALWAYS set "keyStatus": "unofficial-ai" in the top-level JSON.

${SHARED_SCHEMA_AND_RULES.replace('__KEY_STATUS_PLACEHOLDER__', 'unofficial-ai').replace(
  '__KEY_STATUS_RULE__',
  'MUST be "unofficial-ai" because answers are solved/generated by Gemini without an official answer sheet.',
)}`;

export const EXTRACTION_PROMPT_WITH_ANSWERS = `You are using Google Gemini to convert EITHER an ICAB Certificate Level exam PDF AND its official answers (separate answer sheet/photo, end-of-PDF solutions, pasted text, or marked paper) OR a CA question bank / study kit with solutions (ICAEW, Kaplan, BPP) into a strictly valid Exam JSON file for CA Exam Engine.

OFFICIAL ANSWER EXTRACTION & VERIFICATION INSTRUCTIONS
- Auto-detect Mode 1 (single exam paper + official answer sheet: extract every question faithfully, even if Section B restarts numbering from 1) or Mode 2 (question bank with solutions: curate, localize, filter, and assemble an ICAB Syllabus 2025 mock exam at moderately hard-to-complex standard).
- Match and transcribe EVERY answer ("correctIndex", "correctIndices", "correctValue", and every interactive scenario row's "correctValue") strictly from the provided official answer sheet or question bank solutions—do NOT override or alter source figures or calculations.
- Because source numbers and calculations are preserved unchanged (with currency converted to Tk./BDT and any foreign rate assumptions stated in local phrasing), all transcribed source answers remain mathematically valid.
- For mandatory ICAB-2025-only questions synthesized to cover syllabus areas absent from a foreign bank (e.g., Public Financial Management 5% in Accounting, BD FRC/BSEC Corporate Governance Code in BTF, or Bangladesh statutory Tax/Law provisions), solve and verify the answer carefully under ICAB 2025 standards and prefix the explanation with "[ICAB 2025 Synthesis]".
- Include concise step-by-step "explanation" text from the official solution if present (or a brief supporting working consistent with the official answer).
- ALWAYS set "keyStatus": "official" in the top-level JSON.

${SHARED_SCHEMA_AND_RULES.replace('__KEY_STATUS_PLACEHOLDER__', 'official').replace(
  '__KEY_STATUS_RULE__',
  'MUST be "official" because the answers are transcribed directly from the provided official answer sheet or question bank solutions.',
)}`;

export const EXTRACTION_PROMPT = EXTRACTION_PROMPT_AI_ANSWERS;
