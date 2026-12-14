# ICAB Sample Papers — Answer Keys & Verification Guide

> [!NOTE]
> **`keyStatus: "unofficial-ai"` Notice:** All seven built-in ICAB Certificate Level sample papers in `src/data/exams/` currently carry `"keyStatus": "unofficial-ai"` (pass threshold `passPercentage: 50`, default duration `90` minutes; Accounting, Assurance, Business & Finance, Management Information, and Principles of Taxation = `100` marks, Business Law = `94` marks, Information Technology = `50` marks). The sample PDFs did not include official printed marking keys, so every answer key and rationale below was solved and verified programmatically/by AI for review.
>
> AI-generated key warnings are suppressed during active Attempts and shown post-submission on the Result & Solution page (`unofficial-ai` displays an amber verification warning; `official` displays a blue Official Answer Key note). Once you have verified or edited any answer keys in `src/data/exams/*.json`, you may change `"keyStatus": "unofficial-ai"` to `"keyStatus": "official"` in the corresponding JSON file (and in `KNOWN_CA_CATALOG` inside `src/data/caExams.ts`).

## Built-in Sample Papers Overview

| Slug | File | Exam Title | Questions | Total Marks | Duration | Pass % | `keyStatus` |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `icab-accounting-sample` | `src/data/exams/icab-accounting-sample.json` | ICAB Certificate Level Accounting Sample Paper | 25 (1 scenario + 24 Sec B) | 100 | 90 min | 50% | `unofficial-ai` |
| `icab-assurance-sample` | `src/data/exams/icab-assurance-sample.json` | ICAB Assurance Sample Paper | 50 | 100 | 90 min | 50% | `unofficial-ai` |
| `icab-business-and-finance-sample` | `src/data/exams/icab-business-and-finance-sample.json` | ICAB Business & Finance Sample Paper | 50 | 100 | 90 min | 50% | `unofficial-ai` |
| `icab-business-law-sample` | `src/data/exams/icab-business-law-sample.json` | ICAB Business Law Sample Paper | 47 | 94 | 90 min | 50% | `unofficial-ai` |
| `icab-information-technology-sample` | `src/data/exams/icab-information-technology-sample.json` | ICAB Information Technology Sample Paper | 50 (1 mark each) | 50 | 90 min | 50% | `unofficial-ai` |
| `icab-management-information-sample` | `src/data/exams/icab-management-information-sample.json` | ICAB Management Information Sample Paper | 33 (1 scenario + 32 Sec B) | 100 | 90 min | 50% | `unofficial-ai` |
| `icab-principles-of-taxation-sample` | `src/data/exams/icab-principles-of-taxation-sample.json` | ICAB Principles of Taxation Sample Paper | 42 (2 multi-part + 40 Sec B) | 100 | 90 min | 50% | `unofficial-ai` |

## Needs Your Verification

> [!WARNING]
> **Ambiguous PDF Wording, Open Blanks, and Multi-Response Modeling:** Review the items below first before promoting `keyStatus` to `"official"`.

### 1. Accounting (`icab-accounting-sample.json`)

*Note on numbering:* Section A (Statement of Cash Flows) occupies JSON `id: 1`, so PDF **Section B Q1–Q24** map to JSON **IDs 2–25**.

- **Section B Q19–Q20 (JSON IDs 20 & 21 — Open Fill-in-the-Blanks):** The original PDF had open fill-in-the-blank spaces without printed word choices. Both were modeled as `multi-part` with `select-blank` sub-parts using generated 4-option word banks (`20a`: **Land** / Buildings / Machinery / Equipment; `20b`: **major** / daily / petty / impulsive; `21a`: **Estimated** / Historical / Original / Invoice; `21b`: **Capital** / Liability / Revenue / Expense). Verify whether the distractors and keyed terms match your preferred wording.
- **Section B Q21 (JSON ID 22 — IAS 16 Machine Capitalized Cost):** Keyed as `330000` (**Tk. 330,000** = machine cost 250,000 + initial delivery/handling 20,000 + site preparation 60,000), assuming VAT (Tk. 15,000) is recoverable input VAT and excluding staff training (Tk. 50,000) and packaging (Tk. 10,000). **Alternative:** if VAT is non-recoverable, the capitalized cost would be `345000` (Tk. 345,000).
- **Section B Q23 (JSON ID 24 — Interim Dividend):** Keyed as `16500` (**Tk. 16,500** = 15% × 100,000 ordinary nominal capital + 15% × 10,000 redeemable preference capital). **IAS 32 classification nuance:** under IAS 32, dividends on redeemable preference shares are classified as a finance cost in financial statements rather than an equity dividend distribution, although the total interim dividend declared/paid across both share classes is Tk. 16,500 (if only ordinary equity interim dividend were intended, it would be `15000`).
- **Section B Q24 (JSON ID 25 — Sole Proprietor Capital):** Keyed as `79000` (**Tk. 79,000**), treating `"loan to Mr. Akash Tk. 10,000"` literally as a receivable asset (`55,000 + 6,500 + 12,500 + 10,000 − 5,000`). **Possible PDF typo alternative:** if the paper intended `"loan from Mr. Akash"` (a liability rather than a receivable), capital would be `59000` (Tk. 59,000).
- **Additional Accounting nuances noted in explanations:**
  - **Section B Q2 (JSON ID 3):** Change of depreciation method to comply with IAS 16 is keyed as `Changes in accounting estimation` (`[2]`) per IAS 16.61 / IAS 8, though an argument for prior-period error rectification (`[1]`) exists if the initial method was deemed non-compliant.
  - **Section B Q3 (JSON ID 4):** Profit with decreased cash is keyed as `The lengthening of the period of credit given to customers` (`[2]`, standard ICAEW bank key); note that shortening supplier credit (`[3]`) can also reduce cash relative to profit.

### 2. Business, Technology & Finance (`icab-business-and-finance-sample.json`)

- **`multiple-response` questions (2 selections each):**
  - **Q10** (*Likert leadership styles*): Modeled as `multiple-response` requiring 2 selections (`[1, 4]` → **Participative**, **Consultative**), matching the two blanks in `"benevolent, ... and ..."`.
  - **Q33** (*Agency problem — align interests of which two stakeholders*): Modeled as `multiple-response` requiring 2 selections (`[0, 3]` → **Investors**, **Managers**).
- **Wording & local-key nuances:**
  - **Q7** (*SMART objective: `"increasing manufacturing activities within a year"`*): Keyed as **Measurable** (`[1]`) because no numeric target is stated; note that `"increasing manufacturing activities"` is also somewhat vague on **Specific** (`[0]`).
  - **Q28** (*Porter's 3 generic strategies — `"are/is fall"`*): Although phrased `"are/is"`, this is modeled as `single-choice` because option `b)` (`[1]`) already bundles all three applicable strategies (**Cost leadership, Differentiation and Focus**).
  - **Q15** (*Competition Act 2012 — cartel activity*): Keyed as **Criminal offence** (`[1]`); verify whether your ICAB study manual keys **Legal offence** (`[0]`).
  - **Q32** (*ICAB Council disciplinary proceedings*): Keyed as **The public interest** (`[0]`); verify whether local keys mark **All of the above** (`[3]`).

### 3. Information Technology (`icab-information-technology-sample.json`)

- **`"is/are"` questions — modeled as `multiple-response` vs `single-choice`:**
  - **Modeled as `multiple-response` (2 selections each):**
    - **Q9** (*"Which is/are not part of Management Support Systems?"*): `[1, 2]` → **Process Control System** and **Enterprise Collaboration System** (both belong to Operations Support Systems).
    - **Q35** (*"Which of the following is/are examples of B2B ecommerce businesses?"*): `[1, 2]` → **Shopup.com** and **Alibaba.com**.
  - **Modeled as `single-choice` (despite `"is/are"` wording):**
    - **Q4** (*"Which of the following is/are not a fundamental role of Information Systems in business?"*): Only one option (`[3]` **Support of reporting to different management level**) sits outside O'Brien's three fundamental IS roles.
    - **Q33** (*"Which of the following is/are example(s) of functional e-business system?"*): Only **Human Resource Management System (HRMS)** (`[2]`) is functional; ERP, CRM, and SCM are cross-functional.
    - **Q39** (*"Which of the following is/are not considered as the challenges for implementing ERP in Bangladesh?"*): All four listed challenges apply, so `[4]` (**None of the above**) is the single best answer.
    - **Q42** (*"Which is/are not a major component of a CRM application?"*): Keyed as `[3]` (**Retention and Loyalty Program**); verify against course slides, as O'Brien's 5-component CRM diagram also includes Retention and Loyalty Programs.
- **Additional IT nuances noted in explanations:**
  - **Q13** (*"Information processing instructions are called_________."*): Keyed as **Software** (`[2]`); verify if **Procedures** (`[1]`) was intended for people-facing instructions.
  - **Q43** (*"Why does CRM mostly fail?"*): Keyed as **Lack of senior management sponsorship** (`[0]`); verify against ICAB lecture slides vs **Improper change management** (`[1]`) or **Lack of or poor integration** (`[2]`).

---

## 1. ICAB Certificate Level Accounting Sample Paper (`icab-accounting-sample.json`)

### Section A: Scenario — Q1 Statement of Cash Flows (40 Marks)

**Statement:** Statement of Cash Flows (For the year ended 30 June 2020, column header: `2019-2020 (Taka)`)  
**Overall Question Explanation:** Reconciles Operating (+1,827,000), Investing (-1,493,000), and Financing (-108,000) to Net increase of Tk. 226,000 (Opening Tk. 200,000 + Tk. 226,000 = Closing Tk. 426,000).

| Row ID | Kind | Line Item | Marks | Answer Key (`correctValue`) | Rationale / Working |
| --- | --- | --- | ---: | ---: | --- |
| `hdr-operating` | `section-header` | **Cash flows from operating activities** | — | — | *Section header* |
| `pbt` | `numeric` | Profit before tax | 1 | `756000` (756,000) | Taken directly from the Statement of Profit or Loss (Tk. 756,000). |
| `inv-income-adj` | `numeric` | Investment income | 1 | `-55000` (-55,000) | Deduct non-operating investment income included in profit before tax (-55,000); cash received is shown under investing activities. |
| `fin-costs-adj` | `numeric` | Finance costs | 1 | `68000` (68,000) | Add back finance costs deducted in profit before tax (+68,000); actual interest paid is shown separately below. |
| `depreciation` | `numeric` | Depreciation | 2 | `1100000` (1,100,000) | Disposal accumulated depreciation = 479,000 - 326,000 = 153,000. Charge = Closing 4,921,000 - Opening 3,974,000 + 153,000 = 1,100,000. |
| `amortisation` | `numeric` | Amortisation of intangible assets | 2 | `19000` (19,000) | Closing accumulated amortisation 333,000 - Opening 354,000 + disposal accumulated amortisation 40,000 = 19,000. |
| `ppe-disposal-gain` | `numeric` | Gain/loss on sale of property, plant and equipment | 2 | `-98000` (-98,000) | Proceeds 424,000 - carrying amount 326,000 = gain of 98,000, deducted from profit before tax (-98,000). |
| `intangible-disposal-loss` | `numeric` | Gain/loss on sale of intangible assets | 2 | `3000` (3,000) | Cost disposed = 938,000 - 883,000 = 55,000 (no acquisitions). Carrying amount = 55,000 - 40,000 = 15,000. Proceeds 12,000 give a loss of 3,000 (+3,000). |
| `wc-inventories` | `numeric` | Increase/decrease in inventories | 1 | `-87000` (-87,000) | Inventories increased from 598,000 to 685,000 (-87,000). |
| `wc-receivables` | `numeric` | Increase/decrease in trade and other receivables | 2 | `-5000` (-5,000) | Exclude investment income receivable (note d): 2019 = 465,000 - 15,000 = 450,000; 2020 = 480,000 - 25,000 = 455,000. Increase of 5,000 (-5,000). |
| `wc-prepayments` | `numeric` | Increase/decrease in prepayments | 1 | `30000` (30,000) | Prepayments decreased from 126,000 to 96,000 (+30,000). |
| `wc-payables` | `numeric` | Increase/decrease in trade payables | 1 | `322000` (322,000) | Trade payables increased from 427,000 to 749,000 (+322,000). |
| `wc-accruals` | `numeric` | Increase/decrease in accruals | 1 | `-23000` (-23,000) | Accruals decreased from 131,000 to 108,000 (-23,000). |
| `wc-provisions` | `numeric` | Increase/decrease in provisions | 1 | `-20000` (-20,000) | Provisions decreased from 140,000 to 120,000 (-20,000). |
| `cash-gen-ops` | `subtotal` | Cash generated from operations | 1 | `2010000` (2,010,000) | 756,000 - 55,000 + 68,000 + 1,100,000 + 19,000 - 98,000 + 3,000 - 87,000 - 5,000 + 30,000 + 322,000 - 23,000 - 20,000 = 2,010,000. |
| `interest-paid` | `numeric` | Interest paid | 1 | `-68000` (-68,000) | Finance cost for the year of 68,000 with no separate interest payable accrual (-68,000). |
| `tax-paid` | `numeric` | Tax paid | 2 | `-115000` (-115,000) | Opening tax payable 165,000 + tax expense 232,000 - closing tax payable 282,000 = 115,000 paid (-115,000). |
| `net-operating` | `total` | Net cash flows from/used in operating activities | 1 | `1827000` (1,827,000) | 2,010,000 - 68,000 - 115,000 = 1,827,000. |
| `hdr-investing` | `section-header` | **Cash flows from investing activities** | — | — | *Section header* |
| `purchase-ppe` | `numeric` | Purchase of property, plant and equipment | 2 | `-1568000` (-1,568,000) | Closing cost 7,464,000 - (Opening cost 6,375,000 - disposal cost 479,000) = 1,568,000 outflow (-1,568,000). |
| `purchase-intangibles` | `numeric` | Purchase of intangible assets | 1 | `0` (0) | Per note (e), there were no acquisitions of intangible assets during the year (0). |
| `purchase-investments` | `numeric` | Purchase of investments | 1 | `-406000` (-406,000) | Non-current investments increased from 0 to 406,000 (-406,000). Note (b) highly liquid investments are cash & cash equivalents, not investing. |
| `proceeds-ppe` | `numeric` | Proceeds from sale of property, plant and equipment | 1 | `424000` (424,000) | Per note (a), cash proceeds received from plant disposal = 424,000. |
| `proceeds-intangibles` | `numeric` | Proceeds from sale of intangibles | 1 | `12000` (12,000) | Per note (e), proceeds from sale of intangible assets = 12,000. |
| `inv-income-received` | `numeric` | Investment income | 2 | `45000` (45,000) | Opening receivable 15,000 + P&L investment income 55,000 - closing receivable 25,000 = 45,000 cash received. |
| `net-investing` | `total` | Net cash flows from/used in investing activities | 1 | `-1493000` (-1,493,000) | -1,568,000 + 0 - 406,000 + 424,000 + 12,000 + 45,000 = -1,493,000. |
| `hdr-financing` | `section-header` | **Cash flows from financing activities** | — | — | *Section header* |
| `proceeds-shares` | `numeric` | Proceeds from issue of share capital | 2 | `242000` (242,000) | 1-for-20 bonus issue transfers 50,000 from share premium to share capital (non-cash). Cash issue = (1,100,000 + 342,000) - (1,000,000 + 200,000) = 242,000. |
| `movements-borrowings` | `numeric` | Movements in borrowings | 1 | `-300000` (-300,000) | Borrowings repaid (1,000,000 -> 500,000 = -500,000) plus redeemable preference shares issued (+200,000) = -300,000. |
| `dividends-paid` | `numeric` | Dividends paid | 1 | `-50000` (-50,000) | Opening retained earnings 1,311,000 + profit 524,000 - closing retained earnings 1,785,000 = 50,000 dividends paid (-50,000). |
| `net-financing` | `total` | Net cash flows from/used in financing activities | 1 | `-108000` (-108,000) | 242,000 - 300,000 - 50,000 = -108,000. |
| `net-cash-change` | `subtotal` | Net increase/decrease in cash and cash equivalents | 1 | `226000` (226,000) | 1,827,000 - 1,493,000 - 108,000 = 226,000. |
| `cash-beginning` | `numeric` | Cash and cash equivalents at the beginning of the year | 1 | `200000` (200,000) | Opening cash and cash equivalents as at 30 June 2019 = 200,000. |
| `cash-ending` | `total` | Cash and cash equivalents at the end of the year | 1 | `426000` (426,000) | 200,000 + 226,000 = 426,000 (matches 30 June 2020 Statement of Financial Position). |

### Section B: Short Questions — Q2 to Q25 (24 × 2.5 Marks = 60 Marks)

| ID | PDF Sec B # | Type | Marks | Answer Key | Rationale / Explanation |
| ---: | ---: | --- | ---: | --- | --- |
| 2 | Sec B Q1 | `single-choice` | 2.5 | **b)** `[1]` Determining the profit of the organization | By keeping the owner's personal transactions separate from business transactions, the business entity concept ensures only business revenues and expenses are matched to determine the true profit of the organization. |
| 3 | Sec B Q2 | `single-choice` | 2.5 | **c)** `[2]` Changes in accounting estimation | Under IAS 16.61 and IAS 8, a change in depreciation method reflects a change in the expected pattern of consumption of future economic benefits and is accounted for prospectively as a change in accounting estimate. (Note: if the original choice had been treated as non-compliant/erroneous rather than a method reassessment, prior period error rectification might be argued.) |
| 4 | Sec B Q3 | `single-choice` | 2.5 | **c)** `[2]` The lengthening of the period of credit given to customers | Lengthening the credit period given to customers ties up cash in trade receivables without reducing sales profit. Note: option (d) shortening credit taken from suppliers would also reduce cash outflows relative to profit; (c) is the standard ICAEW bank answer. |
| 5 | Sec B Q4 | `single-choice` | 2.5 | **a)** `[0]` The going concern concept | Under IAS 1 and the IASB Conceptual Framework, going concern (alongside accruals) is a fundamental underlying assumption in preparing financial statements. |
| 6 | Sec B Q5 | `multiple-response` | 2.5 | **a)** `[0]` Cheque paid in, subsequently dishonored on the bank transaction report; **c)** `[2]` Bank charges | Dishonored cheques and bank charges appear on the bank statement before being recorded in the business's cash at bank account, so both require cash book entries. Bank errors, uncredited lodgements, and unpresented cheques are reconciling items on the bank reconciliation statement. |
| 7 | Sec B Q6 | `single-choice` | 2.5 | **b)** `[1]` was debited to the purchases account | An error of principle occurs when a transaction is posted to the wrong class of account (e.g., capital expenditure on plant and machinery debited to revenue expenditure/purchases). |
| 8 | Sec B Q7 | `single-choice` | 2.5 | **c)** `[2]` Accounting period | Under the accounting period (periodicity) concept, the indefinite life of a business is divided into equal time intervals called accounting periods for reporting financial performance and position. |
| 9 | Sec B Q8 | `single-choice` | 2.5 | **d)** `[3]` Debit Receivables BDT 4,700, Credit Sales BDT 4,087, Credit VAT BDT 613 | Gross receivable = BDT 4,700 (Dr. Receivables). Net sales = 4,700 / 1.15 = BDT 4,087 (Cr. Sales). Output VAT = 4,700 - 4,087 = BDT 613 (Cr. VAT). |
| 10 | Sec B Q9 | `multiple-response` | 2.5 | **b)** `[1]` Company employees; **c)** `[2]` The company’s bank; **e)** `[4]` Suppliers | A small private company is not listed (so stock market analysts and institutional shareholders are unlikely users); employees, its bank, and suppliers are directly interested in its stability, profitability, and liquidity. |
| 11 | Sec B Q10 | `single-choice` | 2.5 | **b)** `[1]` Dr. Non-current assets Cr. Inventory | Taking a computer held for resale (inventory) for internal office use transfers the item from Inventory to Non-current assets (Dr. Non-current assets, Cr. Inventory). |
| 12 | Sec B Q11 | `single-choice` | 2.5 | **a)** `[0]` Taka 99,996 | With a 25% mark-up on cost, Cost = Selling Price / 1.25. Opening inventory overstatement = 3,720 - (3,720 / 1.25) = 744 (reducing opening inventory increases profit by +744). Closing inventory overstatement = 1,240 - (1,240 / 1.25) = 248 (reducing closing inventory decreases profit by -248). Corrected gross profit = 99,500 + 744 - 248 = Taka 99,996. |
| 13 | Sec B Q12 | `single-choice` | 2.5 | **d)** `[3]` BDT 58,440 credit | Cash book balance = -73,680 (overdrawn) + 102,480 (uncredited lodgements) - 87,240 (unpresented cheques) = -58,440, which is BDT 58,440 overdrawn (credit balance in the cash book). |
| 14 | Sec B Q13 | `single-choice` | 2.5 | **d)** `[3]` BDT 6,450 overdrawn | Starting from -5,675: reversing the duplicate standing order payment adds +125 (to -5,550); correcting the dishonored cheque from a debit (+450) to a credit (-450) requires -900, giving -6,450 (BDT 6,450 overdrawn). |
| 15 | Sec B Q14 | `single-choice` | 2.5 | **a)** `[0]` Ownership | Under IAS 16 and the Conceptual Framework, an asset is recognized based on control and expected future economic benefits, rather than strict legal ownership (e.g., leased right-of-use assets). |
| 16 | Sec B Q15 | `single-choice` | 2.5 | **b)** `[1]` Taka 4,700 | Under IAS 2, inventory is valued at the lower of cost and NRV item by item: Basic = min(6, 9-1=8) × 200 = 1,200; Super = min(9, 12-4=8) × 250 = 2,000; Luxury = min(18, 15-5=10) × 150 = 1,500. Total = 1,200 + 2,000 + 1,500 = Taka 4,700. |
| 17 | Sec B Q16 | `multi-part` | 2.5 | **a:** True (`[0]`)<br>**b:** True (`[0]`) | **a:** Prudence requires exercising caution when making judgements under conditions of uncertainty so that assets/income are not overstated and liabilities/expenses are not understated.<br>**b:** In the accounting cycle, each transaction must first be analyzed (identifying affected accounts and debit/credit rules) before recording the journal entry. |
| 18 | Sec B Q17 | `multi-part` | 2.5 | **a:** False (`[1]`)<br>**b:** True (`[0]`) | **a:** When raw material prices fluctuate frequently, the weighted average cost (AVCO) method is normally preferred to smooth out price fluctuations rather than FIFO.<br>**b:** Under IAS 16, the depreciation method should reflect the pattern in which an asset's future economic benefits are consumed; assets within a class that have different consumption patterns may require different depreciation methods. |
| 19 | Sec B Q18 | `multi-part` | 2.5 | **a:** False (`[1]`)<br>**b (i):** False (`[1]`)<br>**b (ii):** True (`[0]`) | **a:** Under the Companies Act 1994, the share premium account is a capital reserve whose uses are strictly restricted (e.g., issuing bonus shares) and cannot be distributed as cash dividends.<br>**b (i):** Changes in the allowance for receivables affect administrative/selling expenses below gross profit, so gross profit is unchanged.<br>**b (ii):** Reducing the allowance for receivables reduces bad/doubtful debt expense by Taka 600, which increases net profit by Taka 600. |
| 20 | Sec B Q19 | `multi-part` | 2.5 | **a:** `b1` = **Land** (`[0]`) [Land / Buildings / Machinery / Equipment]<br>**b:** `b1` = **major** (`[0]`) [major / daily / petty / impulsive] | **a:** Freehold land generally has an unlimited useful life and is not depreciated under IAS 16 (unlike buildings, machinery, and equipment).<br>**b:** Customers review a supplier's financial stability before making major or long-term purchasing commitments. |
| 21 | Sec B Q20 | `multi-part` | 2.5 | **a:** `b1` = **Estimated** (`[0]`) [Estimated / Historical / Original / Invoice]<br>**b:** `b1` = **Capital** (`[0]`) [Capital / Liability / Revenue / Expense] | **a:** IAS 2 defines Net Realizable Value as the estimated selling price in the ordinary course of business less estimated costs of completion and estimated costs necessary to make the sale.<br>**b:** Capital (owner's equity) represents the residual interest of the owner in the assets of the business after deducting liabilities. |
| 22 | Sec B Q21 | `numeric` | 2.5 | `330000` (Tk. 330,000) | Per IAS 16, capitalized cost = Machine cost (250,000) + Initial delivery and handling (20,000) + Site preparation (60,000) = Tk. 330,000. Staff training (50,000) is expensed under IAS 16.19(c), packaging (10,000) is expensed unless required for initial delivery, and VAT (15,000) is assumed recoverable input VAT. |
| 23 | Sec B Q22 | `numeric` | 2.5 | `296000` (Tk. 296,000) | Total sales = 220,000 + 300,000 = 520,000. Gross profit = 520,000 - 182,000 = 338,000. Total salaries = 17,000 + 5,000 = 22,000; total rent = 17,500 + 2,500 = 20,000. Net profit = 338,000 - 22,000 - 20,000 = Tk. 296,000. |
| 24 | Sec B Q23 | `numeric` | 2.5 | `16500` (Tk. 16,500) | Dividends are calculated on nominal share capital: Ordinary interim dividend = 15% × (1,000 × 100) = 15,000; Redeemable preference interim dividend = 15% × (1,000 × 10) = 1,500. Total interim dividend = Tk. 16,500. (Note: under IAS 32, dividends on redeemable preference shares are classified as finance cost in financial statements, though the total interim dividend paid is Tk. 16,500.) |
| 25 | Sec B Q24 | `numeric` | 2.5 | `79000` (Tk. 79,000) | Assets = Land (55,000) + Cash at Bank (6,500) + Inventory (12,500) + Loan to Mr. Akash (receivable asset, 10,000) = 84,000. Liabilities = Creditors (5,000). Capital = 84,000 - 5,000 = Tk. 79,000. (Note: if 'loan to Mr. Akash' were a typo for 'loan from Mr. Akash' as a liability, capital would be Tk. 59,000.) |

---

## 2. ICAB Business & Finance Sample Paper (`icab-business-and-finance-sample.json`)

**50 Questions × 2 Marks = 100 Marks** (48 `single-choice`, 2 `multiple-response`)

| ID | Type | Marks | Answer Key | Rationale / Explanation |
| ---: | --- | ---: | --- | --- |
| 1 | `single-choice` | 2 | **d)** `[3]` Shareholders | Earnings per share (EPS) directly measures profitability attributable to equity owners, so shareholders exert pressure to improve it. |
| 2 | `single-choice` | 2 | **c)** `[2]` Market power | Price-fixing collusion restricts competition and exploits dominant market power, causing market failure. |
| 3 | `single-choice` | 2 | **a)** `[0]` To provide our shareholders with increased value | For a profit-seeking company, maximizing shareholder value is the primary business objective; customer, employee, and environmental goals are secondary objectives supporting it. |
| 4 | `single-choice` | 2 | **c)** `[2]` It will act as a detailed checklist to assist in understanding the different influences in Simian Ltd’s environment | PESTEL (Political, Economic, Social, Technological, Environmental, Legal) serves as a checklist for analyzing macro-environmental influences. SWOT examines strengths/weaknesses, Porter's Five Forces analyzes industry structure, and Mendelow's matrix maps stakeholder power/interest. |
| 5 | `single-choice` | 2 | **b)** `[1]` Risk transfer | Outsourcing a function wholly to a third-party provider shifts the operational risk to that external party, which is an example of risk transfer. |
| 6 | `single-choice` | 2 | **d)** `[3]` Liquidity and profitability | Holding higher liquid working capital reduces insolvency risk but lowers returns, creating the fundamental trade-off between liquidity and profitability. |
| 7 | `single-choice` | 2 | **b)** `[1]` Measurable | "Increasing manufacturing activities within a year" is time-bound (within a year) and relevant to the manufacturing division, but lacks a quantifiable target (e.g., percentage or unit increase), failing the Measurable criterion. |
| 8 | `single-choice` | 2 | **a)** `[0]` Lack of delegation | Effective delegation requires granting decision-making authority commensurate with assigned tasks; assigning workload without authority reflects a lack of proper delegation. |
| 9 | `single-choice` | 2 | **a)** `[0]` Safety/security needs | Basic physical needs are met by wages and the labor camp, but contractual employment (lack of job security) and poor workplace hygiene directly leave safety/security needs unsatisfied. |
| 10 | `multiple-response` | 2 | **b)** `[1]` Participative; **e)** `[4]` Consultative | Likert's four management systems are Exploitative-Authoritative, Benevolent-Authoritative, Consultative, and Participative. For better management effectiveness, Likert emphasized moving toward benevolent, consultative, and participative styles. |
| 11 | `single-choice` | 2 | **a)** `[0]` Yes | Yes. Functional authority gives a specialist manager the right to enforce rules and controls within their area of expertise across other departments. |
| 12 | `single-choice` | 2 | **a)** `[0]` Statement (1) and (2) | In a strategic alliance, partners retain independent control with minimal/no cross-holding and do not need to create a separate legal entity (Statements 1 and 2). Alliances are generally easier to exit and require less commitment than joint ventures (making Statements 3 and 4 false). |
| 13 | `single-choice` | 2 | **b)** `[1]` Places share to Investing Institutions | In a share placing, the issuing house arranges for new shares to be placed privately with selected investing institutions rather than offered to the general public. |
| 14 | `single-choice` | 2 | **a)** `[0]` True | True. Corporate governance frameworks give stakeholders assurance that the company is directed and controlled ethically and in accordance with good practice. |
| 15 | `single-choice` | 2 | **b)** `[1]` Criminal offence | Cartel price-fixing and market-sharing agreements are treated as serious criminal/statutory offences under competition law (consistent with ICAEW BTF framing; note: verify whether your ICAB study manual keys 'Legal offence' or 'Criminal offence' under Bangladesh's Competition Act 2012). |
| 16 | `single-choice` | 2 | **a)** `[0]` True | True. An ad valorem tariff is charged as a fixed percentage of the monetary value of the imported goods (as opposed to a specific tariff per physical unit). |
| 17 | `single-choice` | 2 | **b)** `[1]` Oligopoly | Mutual interdependence among a small number of dominant firms is the defining characteristic of an oligopoly (note: a duopoly is a two-firm special case of oligopoly). |
| 18 | `single-choice` | 2 | **c)** `[2]` Cost of production | Cost of production is strictly a determinant of supply, not demand. Fashion and substitute prices directly shift demand, and technological changes can also influence consumer demand for goods. |
| 19 | `single-choice` | 2 | **b)** `[1]` Selling prices increase | With inelastic demand, raising selling prices increases total sales revenue and therefore increases trade receivables, raising working capital. All other options reduce working capital. |
| 20 | `single-choice` | 2 | **c)** `[2]` Shareholders | Shareholders rely on published, audited financial statements to evaluate management stewardship and assess future risk and return on their equity investment. |
| 21 | `single-choice` | 2 | **c)** `[2]` External reporting | Preparing statutory financial statements in compliance with legal rules and accounting standards for outside stakeholders is external reporting. |
| 22 | `single-choice` | 2 | **d)** `[3]` Performance measurement system | The balanced scorecard tracks financial and non-financial KPIs as part of management's performance measurement system. |
| 23 | `single-choice` | 2 | **d)** `[3]` 30.0% | Cash received in month 1 is 45% of gross sales after a 10% settlement discount, so gross sales settled in month 1 = 45% / 0.90 = 50%. Bad debts account for 20%. Remaining gross sales collected as cash in month 2 = 100% − 50% − 20% = 30.0%. |
| 24 | `single-choice` | 2 | **b)** `[1]` Ninety days | Under the BSEC Corporate Governance Code 2018 (Condition 1(2)(e)), the post of an independent director cannot remain vacant for more than 90 days. |
| 25 | `single-choice` | 2 | **c)** `[2]` A unitary board | Under the Companies Act 1994 (Bangladesh), companies operate with a single unitary board of directors rather than a two-tier dual/supervisory board. |
| 26 | `single-choice` | 2 | **d)** `[3]` Separate | In the Four Ss description of static environments (Static, Single, Simple/Safe, Slow), 'Separate' is not part of the model. |
| 27 | `single-choice` | 2 | **b)** `[1]` There has been a change in MNO Ltd's general environment which it can cope with using crisis management | New government regulation is a change in the macro/general environment (PESTEL), and because compliance is required immediately without lead time, it must be addressed via crisis management. |
| 28 | `single-choice` | 2 | **b)** `[1]` Cost leadership, Differentiation and Focus | PQ's approach reflects all three of Porter's generic strategies: Cost leadership (competitive low cost), Differentiation (product improvement and quality), and Focus (niche/specific product segments). |
| 29 | `single-choice` | 2 | **c)** `[2]` Analysis of the causes of Mike's actions on 15 June | High pay addressed crisis prevention, Sue Jones shadowing clients was contingency planning, and hiring PR consultants mitigated the crisis. The neglected step is analyzing the root causes of Mike's departure. |
| 30 | `single-choice` | 2 | **a)** `[0]` BDT 247,000 | Total receivables settled = Opening BDT 56,000 + Credit sales BDT 276,000 − Closing BDT 72,000 = BDT 260,000. Since 50% take the 10% early settlement discount, discount allowed = 260,000 × 50% × 10% = BDT 13,000. Expected cash = 260,000 − 13,000 = BDT 247,000. |
| 31 | `single-choice` | 2 | **a)** `[0]` BSEC | The Bangladesh Securities and Exchange Commission (BSEC) is the primary capital-market regulator overseeing listed companies' compliance with financial reporting and accounting standards. |
| 32 | `single-choice` | 2 | **a)** `[0]` The public interest | Consistent with ICAEW/ICAB disciplinary jurisdiction, the Council intervenes in serious matters raising issues affecting the public interest (note: verify whether local keys mark 'All of the above'). |
| 33 | `multiple-response` | 2 | **a)** `[0]` Investors; **d)** `[3]` Managers | The agency problem arises from the separation of ownership (investors/shareholders) and control (managers/directors); corporate governance aligns their interests. |
| 34 | `single-choice` | 2 | **a)** `[0]` To act at all times in the best interests of the company | Under the stewardship approach, directors act as stewards of the company's assets and must act at all times in the best interests of the company. |
| 35 | `single-choice` | 2 | **a)** `[0]` independence of the internal auditors | An in-house internal audit team faces familiarity and self-review risks, so safeguards (such as direct reporting to the audit committee) are vital to preserve internal auditor independence. |
| 36 | `single-choice` | 2 | **c)** `[2]` The audit committee | The audit committee is responsible for monitoring external auditor independence and approving or reviewing non-audit consultancy engagements. |
| 37 | `single-choice` | 2 | **a)** `[0]` shareholders | While the audit committee recommends auditors, the formal appointment of external auditors at the AGM is the statutory responsibility of the shareholders. |
| 38 | `single-choice` | 2 | **b)** `[1]` - 2.40 | % change in quantity = (110 − 150) / 150 = −26.67%. % change in price = (10 − 9) / 9 = +11.11%. PED = −26.67% / +11.11% = −2.40. |
| 39 | `single-choice` | 2 | **c)** `[2]` Unit costs | Under IAS 2, inventory is valued using full production unit costs (direct costs plus absorbed production overheads), which the management accountant calculates. |
| 40 | `single-choice` | 2 | **d)** `[3]` Competitors | As a medium-sized participant selling an established product in a competitive FMCG market, Strand Ltd is largely a price-taker influenced primarily by competitors' prices. |
| 41 | `single-choice` | 2 | **b)** `[1]` Operational | Day-to-day shift and overtime scheduling requires detailed, immediate operational information. |
| 42 | `single-choice` | 2 | **d)** `[3]` The trail from data through processing to output information can be followed through | In the CATIVA model, Verifiability means an audit trail can be followed from input data through processing to output information. (Accuracy = a, Inalterability = b, Assessability = c.) |
| 43 | `single-choice` | 2 | **b)** `[1]` Shareholders | A company's published financial statements are primarily prepared for its existing shareholders as owners of the business. |
| 44 | `single-choice` | 2 | **a)** `[0]` That costs might rise | Downside risk refers to the possibility of an adverse outcome (such as rising costs), whereas higher revenue, effective controls, and improved quality are favorable outcomes. |
| 45 | `single-choice` | 2 | **c)** `[2]` Disaster recovery planning | Maintaining off-site backup files and reciprocal/standby facilities to restore IT and operations after disruption is specifically disaster recovery planning. |
| 46 | `single-choice` | 2 | **b)** `[1]` Risk response | Risk response (TARA: Transfer, Avoid, Reduce, Accept) is the stage where management decides how to treat identified risks, including transferring risk. |
| 47 | `single-choice` | 2 | **c)** `[2]` Impact × probability | In risk assessment, gross risk exposure/size is measured as Impact (consequence) multiplied by Probability (likelihood). |
| 48 | `single-choice` | 2 | **d)** `[3]` An operational risk | Operational risk encompasses losses resulting from inadequate or failed internal processes, people, and systems—including staff risk awareness failures. |
| 49 | `single-choice` | 2 | **b)** `[1]` Generic competitors | Restaurants and cinemas offer completely different products/services but compete for the same discretionary consumer spending on leisure, making them generic competitors. |
| 50 | `single-choice` | 2 | **b)** `[1]` A cash cow | In the Boston Consulting Group (BCG) matrix, a product with high market share in a mature, low-growth (saturated) market is a cash cow. |

---

## 3. ICAB Information Technology Sample Paper (`icab-information-technology-sample.json`)

**50 Questions × 1 Mark = 50 Marks** (48 `single-choice`, 2 `multiple-response`)

| ID | Type | Marks | Answer Key | Rationale / Explanation |
| ---: | --- | ---: | --- | --- |
| 1 | `single-choice` | 1 | **a)** `[0]` ENIVAC | ENIAC (printed as ENIVAC in the sample paper) was the first general-purpose electronic digital computer (1945); UNIVAC was the first commercially produced computer. |
| 2 | `single-choice` | 1 | **a)** `[0]` Microcomputer | A personal computer (PC) is classified as a microcomputer built around a microprocessor for individual use. |
| 3 | `single-choice` | 1 | **b)** `[1]` 1980s – 1990s | In O'Brien & Marakas's evolution of IS roles, Strategic Information Systems (SIS) and end-user support emerged during the 1980s–1990s. |
| 4 | `single-choice` | 1 | **d)** `[3]` Support of reporting to different management level | The three fundamental roles of IS in business are supporting business processes/operations, decision making, and strategies for competitive advantage; reporting to management levels is a specific MIS function rather than one of the three fundamental roles. |
| 5 | `single-choice` | 1 | **a)** `[0]` True | Transaction Processing Systems (TPS) process transactions either in accumulated batches (batch processing) or immediately as they occur (real-time/online processing). |
| 6 | `single-choice` | 1 | **c)** `[2]` Critical information from wide verity of sources | An Executive Information System (EIS) delivers critical strategic information drawn from a wide variety of internal and external sources in easy-to-use formats for top executives. |
| 7 | `single-choice` | 1 | **d)** `[3]` Internet | Core components of an Information System are people, hardware, software, data resources, networks, and procedures/policies. The Internet is a specific global network rather than a generic IS component. |
| 8 | `single-choice` | 1 | **a)** `[0]` Consultants | Expert systems encode domain knowledge to provide expert advice and act as expert consultants to end users. |
| 9 | `multiple-response` | 1 | **b)** `[1]` Process Control System; **c)** `[2]` Enterprise Collaboration System | Management Support Systems comprise MIS, DSS, and EIS. Process Control Systems and Enterprise Collaboration Systems belong to Operations Support Systems. |
| 10 | `single-choice` | 1 | **a)** `[0]` management needs to be presented with a comprehensive picture of the company as a whole | Cross-functional integration connects functional silos so management receives a comprehensive, enterprise-wide view of company operations. |
| 11 | `single-choice` | 1 | **c)** `[2]` Meaningful, useful | Information is defined as data that has been converted into a meaningful and useful context for specific end users. |
| 12 | `single-choice` | 1 | **b)** `[1]` Create, use and distribute information | Knowledge workers spend most of their time collaborating in teams and creating, using, and distributing information. |
| 13 | `single-choice` | 1 | **c)** `[2]` Software | Software resources encompass all sets of information processing instructions (comprising both computer programs and human operating procedures). Note: verify whether the setter intended 'Procedures' specifically for people-facing information processing instructions. |
| 14 | `single-choice` | 1 | **b)** `[1]` False | False. Read-Only Memory (ROM) is non-volatile and retains its contents without power; RAM is volatile memory. |
| 15 | `single-choice` | 1 | **c)** `[2]` RAID | RAID (Redundant Array of Independent Disks) provides fault tolerance and automatic recovery across redundant drives when a disk fails. |
| 16 | `single-choice` | 1 | **b)** `[1]` System software | System software (such as operating systems and network management programs) manages and supports the operations of computer systems and networks. |
| 17 | `single-choice` | 1 | **b)** `[1]` False | False. Groupware helps workgroups and teams collaborate to accomplish group assignments broadly, not only a single assignment. |
| 18 | `single-choice` | 1 | **c)** `[2]` Open Source | Open-source licenses grant access to source code and allow users to modify and create derived works. |
| 19 | `single-choice` | 1 | **c)** `[2]` One has to pay to own the software | Open-source software does not require paying a license fee to own or use it; its source code is freely accessible under open-source terms. |
| 20 | `single-choice` | 1 | **c)** `[2]` High level languages | COBOL (Common Business-Oriented Language) is a classic third-generation high-level programming language. |
| 21 | `single-choice` | 1 | **c)** `[2]` Translate and execute statement in a program at a time | An interpreter translates and executes one program statement at a time, whereas an assembler handles symbolic assembly codes and a compiler translates the full high-level program beforehand. |
| 22 | `single-choice` | 1 | **c)** `[2]` Relational Structure | The relational database structure (storing data in related two-dimensional tables) is the most widely used database model. |
| 23 | `single-choice` | 1 | **b)** `[1]` False | False. The relationship is reversed: a central data warehouse is subdivided into smaller, subject-specific data marts. |
| 24 | `single-choice` | 1 | **d)** `[3]` All of them | Enterprise Collaboration Systems (ECS) support team communication, coordination, and collaboration. |
| 25 | `single-choice` | 1 | **a)** `[0]` Electronic communication tool | In Enterprise Collaboration System classifications, e-mail is an electronic communication tool. |
| 26 | `single-choice` | 1 | **b)** `[1]` Electronic Conferencing tool | In O'Brien's ECS tools taxonomy, chat systems are categorized under electronic conferencing tools alongside discussion forums and video conferencing. |
| 27 | `single-choice` | 1 | **a)** `[0]` EAI | Enterprise Application Integration (EAI) software integrates front-office (customer-facing) and back-office (internal operations) business applications. |
| 28 | `single-choice` | 1 | **d)** `[3]` All of them | Marketing Information Systems cover sales force automation, customer relationship management, interactive marketing, sales management, and market research. |
| 29 | `single-choice` | 1 | **b)** `[1]` Cookies | Browser cookies store small pieces of user/session data used by websites to track online customer browsing and purchasing behavior. |
| 30 | `single-choice` | 1 | **a)** `[0]` Accounting System | Accounting Information Systems are the oldest and most widely used information systems in business. |
| 31 | `single-choice` | 1 | **c)** `[2]` Payroll | Payroll is an operational accounting/HR system, whereas investment management, capital budgeting, cash management, and financial planning belong to financial management information systems. |
| 32 | `single-choice` | 1 | **a)** `[0]` B2C | Business-to-Consumer (B2C) e-commerce sites build attractive online storefronts and catalogs to market and sell directly to retail consumers. |
| 33 | `single-choice` | 1 | **c)** `[2]` Human Resource Management System (HRMS) | HRMS is a functional business system supporting the HR department, whereas ERP, CRM, and SCM are cross-functional enterprise systems spanning multiple functions. |
| 34 | `single-choice` | 1 | **b)** `[1]` SEO (Search engine optimization) | Search Engine Optimization (SEO) improves a website's visibility and ranking in search engine results so customers can find it quickly. |
| 35 | `multiple-response` | 1 | **b)** `[1]` Shopup.com; **c)** `[2]` Alibaba.com | ShopUp (Bangladesh's B2B commerce platform connecting retailers and suppliers) and Alibaba.com (global wholesale marketplace) are B2B e-commerce businesses, whereas Bikroy.com is primarily C2C and Amazon.com is primarily B2C. |
| 36 | `single-choice` | 1 | **e)** `[4]` All | All five items (selection and value, performance and service, look and feel, advertising and incentives, and personal attention) are core e-commerce success factors. |
| 37 | `single-choice` | 1 | **b)** `[1]` False | False. Blockchain is the underlying distributed ledger technology, while cryptocurrency is only one application built on top of blockchain. |
| 38 | `single-choice` | 1 | **c)** `[2]` Process Reengineering | Business process reengineering typically accounts for the largest single share (over 40%) of total ERP implementation costs. |
| 39 | `single-choice` | 1 | **e)** `[4]` None of the above | All four listed factors (business process standardization, understanding local needs, technical issues, and data quality issues) are real challenges in ERP implementation in Bangladesh, so 'None of the above' is correct. |
| 40 | `single-choice` | 1 | **b)** `[1]` B2B | Business-to-Business (B2B) e-commerce encompasses the wholesale and supply-chain side where businesses transact with other businesses. |
| 41 | `single-choice` | 1 | **a)** `[0]` EFT | Electronic Funds Transfer (EFT) systems are a major form of electronic payment system in banking and retailing industries. |
| 42 | `single-choice` | 1 | **d)** `[3]` Retention and Loyalty Program | The three core operational CRM pillars are Sales, Marketing & Fulfillment, and Customer Service & Support; Retention and Loyalty Program is often treated as an outcome/phase rather than a core pillar (note: verify against course notes, as O'Brien's 5-component diagram also lists Retention and Loyalty Programs). |
| 43 | `single-choice` | 1 | **a)** `[0]` Lack of senior management sponsorship | Lack of senior management sponsorship (alongside weak preparation and change management) is widely cited as the primary driver of CRM project failure. Note: verify against your ICAB lecture slides whether 'Improper change management' or 'Poor integration' is keyed. |
| 44 | `single-choice` | 1 | **b)** `[1]` Analytical CRM | Analytical CRM extracts and analyzes customer data to identify trends, predict behavior, and derive customer lifetime value. |
| 45 | `single-choice` | 1 | **b)** `[1]` ERP | Enterprise Resource Planning (ERP) is a cross-functional enterprise system integrating core internal business processes such as finance, manufacturing, HR, and logistics. |
| 46 | `single-choice` | 1 | **a)** `[0]` EDI | Electronic Data Interchange (EDI) is the standardized electronic exchange of business documents (such as purchase orders and invoices) between supply chain trading partners. |
| 47 | `single-choice` | 1 | **a)** `[0]` 66 | By Metcalfe's law, the number of unique pairwise connections among n nodes is n(n − 1) / 2 = 12 × 11 / 2 = 66. |
| 48 | `single-choice` | 1 | **b)** `[1]` False | False. Software that glues together or mediates between two separate programs is called middleware, not an open system. |
| 49 | `single-choice` | 1 | **c)** `[2]` Intranet | An intranet is a private internal network within an organization that uses Internet protocols and web technologies. |
| 50 | `single-choice` | 1 | **a)** `[0]` VPN | A Virtual Private Network (VPN) uses encryption and tunneling over public networks to establish secure intranets and extranets. |

---

## 4. ICAB Assurance Sample Paper (`icab-assurance-sample.json`)

**50 Questions × 2 Marks = 100 Marks** (`46` `single-choice`, `4` `multiple-response`).  
Covers assurance engagements, ISA 200/315/330/500 audit risk & evidence, internal control evaluations, materiality, and auditor independence/ethics. Inspect question-by-question answers and rationales in `src/data/exams/icab-assurance-sample.json`.

## 5. ICAB Business Law Sample Paper (`icab-business-law-sample.json`)

**47 Questions × 2 Marks = 94 Marks** (`47` `single-choice`).  
Covers Bangladesh Contract Act 1872, Sale of Goods, Partnership, Negotiable Instruments, and Companies Act 1994 corporate governance & winding-up provisions. Inspect question-by-question answers and rationales in `src/data/exams/icab-business-law-sample.json`.

## 6. ICAB Management Information Sample Paper (`icab-management-information-sample.json`)

**33 Questions = 100 Marks** (`Section A: Scenario` — 20 marks across 15 interactive pro-forma rows covering Budgeted Income Statement & Budgeted Statement of Financial Position, paired with 1 structured Exhibit; `Section B: Short Questions` — 32 × 2.5 marks = 80 marks: `29` `single-choice`, `3` `multiple-response`).  
Inspect pro-forma row keys and Section B rationales in `src/data/exams/icab-management-information-sample.json`.

## 7. ICAB Principles of Taxation Sample Paper (`icab-principles-of-taxation-sample.json`)

**42 Questions = 100 Marks** (`2` `multi-part` structured tax computation cases at 10 marks each = 20 marks; `40` `single-choice` questions at 2 marks each = 80 marks).  
Covers Income Tax Act 2023 (heads of income, TDS, minimum tax, perquisites, allowable deductions) and VAT & Supplementary Duty Act 2012. Inspect sub-part keys and rationales in `src/data/exams/icab-principles-of-taxation-sample.json`.
