export type GuideSubjectSlug =
  | 'accounting'
  | 'assurance'
  | 'business-technology-finance'
  | 'business-law'
  | 'information-technology'
  | 'management-information'
  | 'principles-of-taxation';

export interface GuideWeightRow {
  area: string;
  weightPct: number;
  weightLabel: string;
  weightSub?: string;
  topics: string;
}

export interface GuideStrategyItem {
  badge: string;
  priority: 'high' | 'medium' | 'focus';
  share: string;
  title: string;
  text: string;
}

export interface SubjectGuideData {
  slug: GuideSubjectSlug;
  name: string;
  examFilterSubject: string;
  marksLabel: string;
  durationLabel: string;
  tablePracticeFormat: string;
  tablePracticeBoldNote?: string;
  heroTags: readonly string[];
  heroTitle: string;
  heroIntro: string;
  callout?: { title: string; text: string };
  practiceFormatSummary: string;
  weightIntro: string;
  weightRows: readonly GuideWeightRow[];
  strategies: readonly GuideStrategyItem[];
  coreAreas: readonly string[];
  prepTip: string;
  ctaLabel: string;
}

export interface GuideFeatureItem {
  title: string;
  text: string;
}

export interface GuideFaqItem {
  question: string;
  answer: string;
}

export const GUIDE_SUBJECTS: readonly SubjectGuideData[] = [
  {
    slug: 'accounting',
    name: 'Accounting',
    examFilterSubject: 'Accounting',
    marksLabel: '100 marks',
    durationLabel: '90 min',
    tablePracticeFormat:
      'Pro-forma financial statement scenarios (SOFP, SOPL, SOCIE, IAS 7 Cash Flows) plus short objective questions; question counts vary across Level 1–3, Final, and custom papers.',
    heroTags: ['100 marks', '90 min default', 'Free · Server-graded Leaderboard'],
    heroTitle: 'Accounting — CA Online Mock Exam (ICAB Certificate Level)',
    heroIntro:
      'Accounting is a foundational Certificate Level paper in Bangladesh Chartered Accountancy. Exams test double-entry bookkeeping, year-end adjustments, preparation of financial statements, and IAS/IFRS fundamentals using both structured pro-forma tables and short objective questions.',
    callout: {
      title: 'Technical Standards Scope (ICAB Syllabus 2025)',
      text: 'Core coverage includes the IFRS Conceptual Framework, IAS 1, IAS 2, IAS 7, IAS 8, and IAS 16. Awareness-level coverage includes IAS 36, IAS 37, IAS 38 (Level C), IFRS 15 (Level C), IFRS 16 (Level D), and sustainability standards IFRS S1 & S2 (Level D).',
    },
    practiceFormatSummary:
      'Pro-forma financial statement scenarios (SOFP, SOPL, SOCIE, IAS 7 Cash Flows) plus short objective questions; question counts vary across Level 1–3, Final, and custom papers.',
    weightIntro: '',
    weightRows: [
      {
        area: 'Preparing financial statements',
        weightPct: 40,
        weightLabel: '40%',
        topics:
          'Components & interrelationships of financial statements, accrual vs cash basis, and preparing SOFP, SOPL, SOCIE, and extracts for sole traders, partnerships, and limited companies (plus IAS 1, IAS 7 Cash Flows).',
      },
      {
        area: 'Maintaining financial records',
        weightPct: 20,
        weightLabel: '20%',
        topics:
          'Purpose of financial records, source documents, double-entry bookkeeping, and recording income, expenses, assets, liabilities, and equity under applicable standards (IAS 2, IAS 16).',
      },
      {
        area: 'Adjustments to accounting records and financial statements',
        weightPct: 20,
        weightLabel: '20%',
        topics:
          'Identifying and correcting omissions and straightforward errors, effect on financial statements, nominal ledger correction journals, accruals/prepayments, and IAS 8 changes/errors.',
      },
      {
        area: 'Accounting concepts, ethics and sustainability',
        weightPct: 15,
        weightLabel: '15%',
        topics:
          'IASB & local standard-setting, qualitative characteristics, IFRS Conceptual Framework, fair presentation / true & fair view, accrual vs cash vs break-up basis, IESBA/ICAB Code of Ethics, and ISSB / IFRS S1 & S2 sustainability disclosure basics.',
      },
      {
        area: 'Public Financial Management',
        weightPct: 5,
        weightLabel: '5%',
        topics:
          'Public vs private sector, legal/administrative PFM framework, Bangladesh budget preparation & classification code, public sector accounting objectives, fund accounting, IPSAS overview, and IFMIS.',
      },
    ],
    strategies: [
      {
        badge: 'High Priority',
        priority: 'high',
        share: '80% of marks',
        title: 'Preparing FS (40%) + Adjustments (20%) + Financial Records (20%)',
        text: 'Master trial-balance-to-FS workflows, IAS 7 cash flow layouts, and error-correction journals first since 4 in 5 marks sit here.',
      },
      {
        badge: 'Medium Priority',
        priority: 'medium',
        share: '15% of marks',
        title: 'Concepts, Ethics & Sustainability',
        text: 'Drill Conceptual Framework definitions, qualitative characteristics, true & fair view, ICAB/IESBA principles, and IFRS S1/S2/ISSB scope.',
      },
      {
        badge: 'Focused Coverage',
        priority: 'focus',
        share: '5% of marks',
        title: 'Public Financial Management',
        text: 'Target crisp fundamentals: Bangladesh budget cycle & classification, IPSAS cash vs accrual basics, fund accounting, and IFMIS purpose.',
      },
    ],
    coreAreas: [
      'Statement of Cash Flows (IAS 7) — operating, investing, and financing activities',
      'Statements of Profit or Loss, Financial Position, and Changes in Equity (IAS 1) with year-end adjustments',
      'Property, plant & equipment, depreciation methods, and disposals (IAS 16)',
      'Inventory valuation and cost formulas (IAS 2)',
      'Trade receivables, allowances for doubtful debts, accruals, prepayments, and error-correction journals (IAS 8)',
      'IFRS Conceptual Framework, IESBA/ICAB Code of Ethics, ISSB / IFRS S1 & S2 sustainability disclosures, and Public Financial Management (IPSAS & IFMIS)',
    ],
    prepTip:
      'Use the built-in split-pane scenario workspace and calculator on Accounting papers to keep reference exhibits visible while completing pro-forma cash flow or financial statement rows.',
    ctaLabel: 'Start Accounting Mock Exam →',
  },
  {
    slug: 'assurance',
    name: 'Assurance',
    examFilterSubject: 'Assurance',
    marksLabel: '100 marks',
    durationLabel: '90 min',
    tablePracticeFormat:
      'Objective & scenario-based questions covering assurance concepts, internal controls, evidence, and ethics; question counts vary across Level 1–3, Final, and custom papers.',
    heroTags: ['100 marks', '90 min default', 'Free · Server-graded Leaderboard'],
    heroTitle: 'Assurance — CA Online Mock Exam (ICAB Certificate Level)',
    heroIntro:
      'Assurance introduces the purpose, process, and ethical framework of statutory audit and assurance engagements in Bangladesh. Papers focus on how auditors assess risk, evaluate internal controls, gather reliable evidence, and respond to threats to independence.',
    practiceFormatSummary:
      'Objective & scenario-based questions covering assurance concepts, internal controls, evidence, and ethics; question counts vary across Level 1–3, Final, and custom papers.',
    weightIntro: '',
    weightRows: [
      {
        area: 'Gathering evidence on an assurance engagement',
        weightPct: 35,
        weightLabel: '35%',
        topics:
          'Documentation (ISA 230), remote auditing & data analytics software, tests of controls vs substantive/analytical procedures (ISA 330/500/520), reliability & sufficiency, sampling risk (ISA 530), external confirmations (ISA 505), written representations (ISA 580), escalating issues.',
      },
      {
        area: 'Internal controls and information flows',
        weightPct: 25,
        weightLabel: '25%',
        topics:
          'Principles & components of internal control, over-dependence on IT, cloud computing & business process flows, general IT vs information-processing controls, preventative vs detective controls, cyber/digital/supply-chain risk mitigation, deficiencies, internal audit (ISA 610).',
      },
      {
        area: 'The concept, process and need for assurance',
        weightPct: 20,
        weightLabel: '20%',
        topics:
          'Reasonable vs limited assurance, financial & non-financial/sustainability reports, parties & expectation gap, accepting/planning/risk assessment (ISA 200/300/315), ESG & going concern, materiality including double materiality (ISA 320), reporting, professional skepticism & fraud vs error (ISA 240).',
      },
      {
        area: 'Professional ethics and regulatory issues',
        weightPct: 20,
        weightLabel: '20%',
        topics:
          'IESBA & ICAB Code of Ethics (rules vs principles), 5 fundamental principles, independence & ethical conflicts, confidentiality/GDPR/accidental disclosure, reporting money laundering, 6 threats (self-interest, self-review, management, advocacy, familiarity, intimidation) & safeguards.',
      },
    ],
    strategies: [
      {
        badge: 'High Priority',
        priority: 'high',
        share: '60% of marks',
        title: 'Evidence (35%) + Internal Controls (25%)',
        text: 'Practice scenario classification of tests of control vs substantive procedures, preventative vs detective/IT controls, and reliability hierarchy of audit evidence.',
      },
      {
        badge: 'Core Pillars',
        priority: 'medium',
        share: '40% of marks',
        title: 'Concept & Process (20%) + Ethics & Regulation (20%)',
        text: 'Memorize the 6 ethical threats & matching safeguards, reasonable vs limited assurance distinctions, double materiality, and GDPR/AML disclosure exceptions.',
      },
      {
        badge: 'Time Allocation',
        priority: 'focus',
        share: 'Exam Tip',
        title: 'Balance Scenario Depth with Ethics Speed',
        text: 'Give the heaviest revision block to evidence-gathering and internal control scenarios, while keeping ethics sharp for quick, high-accuracy marks.',
      },
    ],
    coreAreas: [
      'Reasonable vs limited assurance, sustainability/ESG reports, expectation gap, and double materiality (ISA 320)',
      'Accepting, planning, risk assessment, and fraud vs error (ISA 200, 240, 300, 315)',
      'Audit evidence, remote auditing, data analytics, analytical procedures, and sampling (ISA 230, 330, 500, 505, 520, 530, 580)',
      'Internal control systems — general IT, cloud/cyber risks, preventative vs detective controls, and internal audit (ISA 610)',
      'IESBA & ICAB Code of Ethics, 5 fundamental principles, 6 threats & safeguards, GDPR, and money laundering reporting',
    ],
    prepTip:
      'Flag borderline ethics or internal-control questions during the timed sitting, then review every explanation with the built-in answer-review dictionary lookup after submitting.',
    ctaLabel: 'Start Assurance Mock Exam →',
  },
  {
    slug: 'business-technology-finance',
    name: 'Business, Technology & Finance',
    examFilterSubject: 'Business, Technology & Finance',
    marksLabel: '100 marks',
    durationLabel: '90 min',
    tablePracticeFormat:
      'Objective questions covering finance, corporate governance, economics, and technology/data analysis; question counts vary across Level 1–3, Final, and custom papers.',
    heroTags: ['100 marks', '90 min default', 'Free · Server-graded Leaderboard'],
    heroTitle: 'Business, Technology & Finance — CA Online Mock Exam (ICAB Certificate Level)',
    heroIntro:
      'Business, Technology & Finance (BTF) connects organisational management, corporate governance, financial markets, economics, and emerging digital technologies to the role of a Chartered Accountant in Bangladesh.',
    practiceFormatSummary:
      'Objective questions covering finance, corporate governance, economics, and technology/data analysis; question counts vary across Level 1–3, Final, and custom papers.',
    weightIntro: '',
    weightRows: [
      {
        area: 'The role of finance and the finance function',
        weightPct: 25,
        weightLabel: '25%',
        topics:
          'Structure/roles of finance, financial information & limits, information security, performance & climate/natural-capital measurement, financial controls, banking system, money & capital markets, equity/debt/export/green finance.',
      },
      {
        area: 'Key issues for the accountancy profession and business',
        weightPct: 20,
        weightLabel: '20%',
        topics:
          'Accountancy profession & FRC regulation in Bangladesh, corporate governance & stakeholder needs, BD Corporate Governance Code, external vs internal audit roles, business ethics & ethical culture.',
      },
      {
        area: 'Technology and data analysis',
        weightPct: 20,
        weightLabel: '20%',
        topics:
          'Qualities of good information, data sources & analysis, spreadsheets, data problems/bias, presentation, Big Data & data science, Digital Finance Ecosystem, emerging tech supporting business functions, information systems & cyber risk.',
      },
      {
        area: 'The external environment of business',
        weightPct: 15,
        weightLabel: '15%',
        topics:
          'Macroeconomic environment, demand/supply/equilibrium, elasticity, market structures & failures, external regulation (competition, externalities, people), international legislation & trade.',
      },
      {
        area: 'Business objectives and functions',
        weightPct: 10,
        weightLabel: '10%',
        topics:
          'Business purpose, stakeholders, mission/goals, sustainability & climate change, management hierarchy/power/authority/delegation, culture, marketing, operations, procurement, HRM, IT, organisational behaviour.',
      },
      {
        area: 'Business and organisational structures',
        weightPct: 10,
        weightLabel: '10%',
        topics:
          'Organisational structures, centralisation vs decentralisation, span of control (tall/flat), mechanistic vs organic, sole trader/partnership/company/alliances, business strategy basics, risk management, crisis/BCP/DRP.',
      },
    ],
    strategies: [
      {
        badge: 'High Priority',
        priority: 'high',
        share: '65% of marks',
        title: 'Finance Function (25%) + Profession/Governance (20%) + Tech & Data Analysis (20%)',
        text: 'Prioritize finance sources, BD Corporate Governance Code/FRC, green finance, Big Data, Digital Finance Ecosystem, and cyber risks.',
      },
      {
        badge: 'Medium Priority',
        priority: 'medium',
        share: '15% of marks',
        title: 'External Environment',
        text: 'Focus on supply/demand shifts, elasticity, market failures, and competition/trade regulation.',
      },
      {
        badge: 'Foundation Coverage',
        priority: 'focus',
        share: '20% of marks',
        title: 'Objectives/Functions (10%) + Structures & Risk (10%)',
        text: 'Secure quick marks on management models, tall/flat structures, business forms, and resilience/BCP terminology.',
      },
    ],
    coreAreas: [
      'Sources of finance (equity, debt, export, green finance), banking system, money & capital markets, and climate/natural-capital measurement',
      'Accountancy profession, FRC oversight in Bangladesh, BD Corporate Governance Code, and ethical culture',
      'Big Data, data science, Digital Finance Ecosystem, spreadsheets, emerging tech, information systems, and cyber risk',
      'Macroeconomic environment, supply/demand, elasticity, market failures, and international trade/competition regulation',
      'Business objectives, sustainability, management hierarchy, organisational structures, and crisis/BCP/DRP resilience',
    ],
    prepTip:
      'Practice across all four BTF difficulty stages (Level 1 through Final) and track cumulative marks-weighted progress on the live Course Overall leaderboard.',
    ctaLabel: 'Start BTF Mock Exam →',
  },
  {
    slug: 'business-law',
    name: 'Business Law',
    examFilterSubject: 'Law',
    marksLabel: '100 marks',
    durationLabel: '60 min',
    tablePracticeFormat:
      'Objective practice questions on Bangladesh commercial & corporate statutes (100 marks / 60 min syllabus blueprint; bundled sample set is 47 questions / 94 marks, 60 min; question counts vary across papers).',
    tablePracticeBoldNote:
      '(Main exam: written format — 100 marks / 60 min.)',
    heroTags: ['100 marks blueprint (sample: 47Q / 94)', '60 min default', 'Main exam: Written format'],
    heroTitle: 'Business Law — CA Online Mock Exam (ICAB Certificate Level)',
    heroIntro:
      'Business Law covers the statutory rules governing commercial agreements, business entities, negotiable instruments, and corporate duties in Bangladesh. Questions test precise legal definitions, statutory time limits, and exception clauses.',
    callout: {
      title: 'Important Exam Format Note',
      text: 'The main ICAB Business Laws exam is held in written format (not MCQ) under the official 100-mark, 60-minute syllabus blueprint, with ICAB Syllabus 2025 specification grid weights split 15 / 15 / 10 / 10 out of 50 (30% / 30% / 20% / 20% across the Companies Act, Contract & Sale of Goods Acts, Negotiable Instruments Act, and Partnership Act). CA Exam Engine provides 60-minute CBT Mock sets using these proportional weights to drill rapid statutory recall — the bundled ICAB Business Law Sample Paper contains 47 questions / 94 marks (60 min), while other practice papers and custom uploads follow the 100-mark / 60-minute blueprint.',
    },
    practiceFormatSummary:
      '60-minute CBT Mock sets focused on core Bangladesh commercial and corporate statutes (official syllabus blueprint: 100 marks / 60 min; bundled sample practice set: 47 questions / 94 marks, 60 min; question counts may vary across papers and custom uploads).',
    weightIntro:
      'Official ICAB Syllabus 2025 specification grid (p.52), shown as proportional percentages (30% / 30% / 20% / 20%) across the four Acts alongside the 50-mark grid split (15 / 15 / 10 / 10).',
    weightRows: [
      {
        area: 'The Companies Act 1994',
        weightPct: 30,
        weightLabel: '30%',
        weightSub: '15 / 50 marks in Syllabus 2025',
        topics:
          'Forms of business vs companies, corporate personality & limited liability, incorporation/registration, capital/shares/prospectus/allotment/transfer/transmission, MoA & AoA, statutory filings & records, capital maintenance/buyback/reduction/dividends, directors (appointment, removal, meetings, powers & binding contracts), shareholder remedies.',
      },
      {
        area: 'The Contract Act 1872 & The Sale of Goods Act 1930',
        weightPct: 30,
        weightLabel: '30%',
        weightSub: '15 / 50 marks in Syllabus 2025',
        topics:
          'Contract formation, agreement, consideration, intention, privity, performance, termination, breach, discharge, exemption clauses, remedies, void/voidable/illegal contracts, agency (creation, duties, express/implied/apparent authority); Sale of Goods formation, effects, performance, rights of unpaid seller against goods, suits for breach.',
      },
      {
        area: 'The Negotiable Instruments Act 1881',
        weightPct: 20,
        weightLabel: '20%',
        weightSub: '10 / 50 marks in Syllabus 2025',
        topics:
          'Promissory notes, bills of exchange, cheques, payment & interest, discharge from liability, notice of dishonour, special rules for cheques/bills, penalties for cheque dishonour due to insufficient funds.',
      },
      {
        area: 'The Partnership Act 1932',
        weightPct: 20,
        weightLabel: '20%',
        weightSub: '10 / 50 marks in Syllabus 2025',
        topics:
          'Creation & existence of partnership, comparison vs co-ownership/company/HUF, classes of partners, partnership property, registration, inter-se & third-party relations, rights/duties/authority of partners, minor as partner, reconstitution & dissolution scenarios.',
      },
    ],
    strategies: [
      {
        badge: 'High Priority',
        priority: 'high',
        share: '60% weight · 30/50 marks',
        title: 'Companies Act + Contract & Sale of Goods',
        text: "Companies Act (30%) + Contract & Sale of Goods (30%) — spend the majority of revision here; drill corporate personality, share capital maintenance, directors' authority, breach remedies, agency, and unpaid seller rights.",
      },
      {
        badge: 'Supporting Acts',
        priority: 'medium',
        share: '40% weight · 20/50 marks',
        title: 'NI Act & Partnership Act',
        text: "NI Act (20%) + Partnership Act (20%) — high-return statutory areas with crisp rules (cheque dishonour notice/penalties, minor's position, implied authority, dissolution order).",
      },
      {
        badge: 'Written Exam Bridge',
        priority: 'focus',
        share: '60 min · Written',
        title: 'Convert CBT Mock Recall to IRAC Answers',
        text: 'Use CA Exam Engine CBT Mock sets to lock in statutory rules quickly, then practice writing short Issue–Rule–Application–Conclusion (IRAC) answers timed for the 60-minute written main exam.',
      },
    ],
    coreAreas: [
      'Contract Act fundamentals — offer, acceptance, consideration, and breach',
      'Law of agency, indemnity, guarantee, bailment, and pledge',
      'Negotiable Instruments Act — cheques, promissory notes, bills of exchange, and dishonour',
      'Partnership Act — rights, duties, liabilities, and dissolution',
      'Companies Act essentials — incorporation, directors, meetings, and capital rules',
      'Statutory compliance, offences, and remedies in commercial practice',
    ],
    prepTip:
      'Pay close attention to statutory exceptions and numeric notice periods when answering Law questions, and use the post-submission review to revisit wrong or flagged items.',
    ctaLabel: 'Start Law Mock Exam →',
  },
  {
    slug: 'information-technology',
    name: 'Information Technology',
    examFilterSubject: 'Information Technology',
    marksLabel: '50 marks',
    durationLabel: '60 min',
    tablePracticeFormat:
      'Introductory, Intermediate, and Final practice sets (50 marks, 60 min; question counts vary).',
    tablePracticeBoldNote: '(Main exam: 25 MCQs only.)',
    heroTags: ['50 marks', '60 min default', 'Free · Server-graded Leaderboard'],
    heroTitle: 'Information Technology — CA Online Mock Exam (ICAB Certificate Level)',
    heroIntro:
      'Information Technology builds practical fluency in computing hardware, software, data management, networking, cybersecurity, enterprise information systems, and IT general controls needed by modern Chartered Accountants.',
    callout: {
      title: 'Important Exam Format Note',
      text: 'The main ICAB Information Technology exam is based on 25 MCQs only (50 marks, 60 min). CA Exam Engine provides fuller practice sets so you can prepare more thoroughly across the syllabus (practice set question counts may vary).',
    },
    practiceFormatSummary:
      'Introductory, Intermediate, and Final practice sets (50 marks, 60 min default; question counts may vary across papers).',
    weightIntro:
      'Official ICAB Syllabus 2025 specification grid (p.57) for the 50-mark, 60-minute Information Technology exam.',
    weightRows: [
      {
        area: 'Building Information Systems',
        weightPct: 30,
        weightLabel: '30%',
        weightSub: '15 / 50 marks',
        topics:
          'Project governance & management, business case & feasibility analysis, system development methodologies (SDLC), testing methodologies, implementation controls, configuration & release management.',
      },
      {
        area: 'Managing Information Systems',
        weightPct: 30,
        weightLabel: '30%',
        weightSub: '15 / 50 marks',
        topics:
          'System migration, infrastructure deployment, data conversion, post-implementation review, problem & incident management, change/configuration/release & patch management, IT service level management (SLAs).',
      },
      {
        area: 'Information Technologies',
        weightPct: 20,
        weightLabel: '20%',
        weightSub: '10 / 50 marks',
        topics:
          'Hardware (micro/midrange/mainframe/mobile & peripherals), software (system/app/open-source), data resource management & DBMS, telecommunications & networks (TCP/IP, 7-layer OSI, client/server), cloud computing, mobile computing, IoT, data encryption & security, e-commerce (including accounting implications).',
      },
      {
        area: 'Business Continuity Planning & Disaster Recovery',
        weightPct: 20,
        weightLabel: '20%',
        weightSub: '10 / 50 marks',
        topics:
          'Business Impact Analysis (BIA), data backup/storage/restoration, failover systems, Business Continuity Plan (BCP), Disaster Recovery Plans (DRP).',
      },
    ],
    strategies: [
      {
        badge: 'High Priority',
        priority: 'high',
        share: '60% · 30/50 marks',
        title: 'Building IS & Managing IS',
        text: 'Building IS (15) + Managing IS (15) — master SDLC vs agile selection, testing stages, migration/data conversion controls, incident vs problem management, change/patch controls, and SLA monitoring.',
      },
      {
        badge: 'Core Technical & Resilience',
        priority: 'medium',
        share: '40% · 20/50 marks',
        title: 'Information Technologies & BCP/DRP',
        text: 'Information Technologies (10) + BCP & DRP (10) — focus on DBMS vs file-processing, OSI/TCP-IP layers, cloud/IoT/encryption security, e-commerce controls, BIA, backup types, and BCP vs DRP differences.',
      },
      {
        badge: '25-MCQ Main Exam Pacing',
        priority: 'focus',
        share: '60 min · 25 MCQs',
        title: 'Read Qualifiers & Build Speed',
        text: 'In the real 60-minute, 25-MCQ exam (2 marks per question), read "most appropriate / NOT" qualifiers carefully; use the fuller mock sets here to build speed and broad recall.',
      },
    ],
    coreAreas: [
      'Computer hardware, operating systems, utility software, and office productivity tools',
      'Networking fundamentals, internet protocols, cloud services, and remote access',
      'Database management systems (DBMS), relational concepts, SQL basics, and data integrity',
      'Cybersecurity threats, encryption, access controls, firewalls, and backup strategies',
      'Accounting Information Systems (AIS), ERP platforms, and transaction processing',
      'IT governance, general controls, application controls, and business continuity',
      'ICAB 2025 ICT Lab focus: Accounting Software Implementation (QuickBooks/Sage) and Applied Excel for Accountants (PivotTables, XLOOKUP/INDEX-MATCH, PowerPivot, dashboards)',
    ],
    prepTip:
      'Always double-check wording on "which of the following" items and remember that the main exam is 25 MCQs only — practicing fuller mock sets helps build speed and accuracy well beyond exam length.',
    ctaLabel: 'Start IT Mock Exam →',
  },
  {
    slug: 'management-information',
    name: 'Management Information',
    examFilterSubject: 'Management Information',
    marksLabel: '100 marks',
    durationLabel: '90 min',
    tablePracticeFormat:
      'Scenario budgeting/costing items plus short objective questions; question counts vary across papers.',
    heroTags: ['100 marks', '90 min default', 'Free · Server-graded Leaderboard'],
    heroTitle: 'Management Information — CA Online Mock Exam (ICAB Certificate Level)',
    heroIntro:
      'Management Information equips CA candidates to measure costs, prepare operational budgets, analyse variances, evaluate performance, and support short-term managerial decisions with quantitative evidence.',
    practiceFormatSummary:
      'Scenario budgeting/costing items plus short objective questions — for example, the bundled sample paper pairs a 20-mark Budgeted Income Statement & Balance Sheet scenario with 32 short questions (2.5 marks each), while question counts vary across additional papers and custom uploads.',
    weightIntro:
      'Official ICAB Syllabus 2025 specification grid (p.37) showing exam weighting across all six examinable areas.',
    weightRows: [
      {
        area: 'Performance Management & External Environment of Business',
        weightPct: 25,
        weightLabel: '25%',
        weightSub: 'Combined in 2025 grid',
        topics:
          'Variances between actual vs standard/budgeted performance (price & volume effects and causes), key macroeconomic factors affecting businesses, national & international regulatory impacts.',
      },
      {
        area: 'Costing and Pricing',
        weightPct: 20,
        weightLabel: '20%',
        topics:
          'Cost classification (fixed/variable/direct/indirect), overhead absorption rates, marginal vs absorption costing & profit reconciliation, cost-based pricing, price mechanism & elasticity, internal transfer pricing.',
      },
      {
        area: 'Budgeting and Forecasting',
        weightPct: 20,
        weightLabel: '20%',
        topics:
          'High/low & time-series forecasting, data analytics in budgeting, correlation vs causation, preparing budgets, bottom-up vs top-down & zero-based vs incremental budgeting, cash budgets, operating/cash cycle, working capital & treasury (with sustainability).',
      },
      {
        area: 'Management Decision Making',
        weightPct: 20,
        weightLabel: '20%',
        topics:
          'Breakeven point, contribution & margin of safety, limiting-factor scarce-resource allocation, NPV/IRR/Payback/ARR investment appraisal (advantages, limitations, and sustainability considerations).',
      },
      {
        area: 'Technology and Data Analysis',
        weightPct: 10,
        weightLabel: '10%',
        topics:
          'Purpose/types/sources & comparability of data, populations/surveys/frequency distributions/basic sampling, data errors & protection, spreadsheets & chart/visualisation interpretation, automation/AI/ML/RPA disruption.',
      },
      {
        area: 'Ethics',
        weightPct: 5,
        weightLabel: '5%',
        topics:
          'Ethical issues in preparing, presenting & interpreting management information, and in collecting, analysing, visualising & using data (data bias and professional scepticism).',
      },
    ],
    strategies: [
      {
        badge: 'Quantitative Core',
        priority: 'high',
        share: '85% of marks',
        title: 'Four Core Calculation Pillars',
        text: 'Performance/External (25%) + Costing & Pricing (20%) + Budgeting & Forecasting (20%) + Decision Making (20%) — practice full numerical drills with the built-in calculator: marginal vs absorption reconciliation, price/volume variances, cash budgets, limiting factors, and NPV/IRR.',
      },
      {
        badge: 'High-Speed Theory',
        priority: 'medium',
        share: '15% of marks',
        title: 'Tech, Data Analysis & Ethics',
        text: 'Tech & Data Analysis (10%) + Ethics (5%) — lock in sampling/data error definitions, correlation vs causation, AI/ML/RPA impacts, data bias, and ethical safeguards for quick low-effort marks.',
      },
      {
        badge: 'Scenario Workspace Tip',
        priority: 'focus',
        share: 'Split-pane view',
        title: 'Cross-Check Exhibits & Signs',
        text: 'On budgeting/statement scenarios, keep reference exhibits open in the split-pane view and double-check working-capital timing and signs.',
      },
    ],
    coreAreas: [
      'Cost classification, absorption costing, and marginal costing',
      'Budget preparation — sales, production, cash budgets, and budgeted financial statements',
      'Standard costing and basic variance analysis (material, labour, overhead, sales)',
      'Cost-volume-profit (CVP) and breakeven analysis',
      'Working capital management, EOQ, and short-term investment appraisal',
      'Performance measurement, responsibility centres, and management reporting',
    ],
    prepTip:
      'Use the strict numeric entry format (no commas or currency symbols) and the built-in calculator during MGT mock tests to mirror computer-based exam entry rules.',
    ctaLabel: 'Start MGT Mock Exam →',
  },
  {
    slug: 'principles-of-taxation',
    name: 'Principles of Taxation',
    examFilterSubject: 'Principles of Taxation',
    marksLabel: '100 marks',
    durationLabel: '90 min',
    tablePracticeFormat:
      'Multi-part Income Tax, VAT & Customs cases plus objective questions; question counts vary across papers.',
    heroTags: ['100 marks', '90 min default', 'Free · Server-graded Leaderboard'],
    heroTitle: 'Principles of Taxation — CA Online Mock Exam (ICAB Certificate Level)',
    heroIntro:
      'Principles of Taxation tests understanding of the Bangladesh direct and indirect tax framework, covering computation of taxable income, tax rebates, withholding taxes, assessment procedures, VAT registration, input tax credit, and statutory penalties.',
    callout: {
      title: 'ICAB 2025 Applicability Rule',
      text: 'Tax laws, rules, and orders effective at least 3 months before the exam month are examinable (for example, changes effective up to 31 August apply to December exams).',
    },
    practiceFormatSummary:
      'Multi-part Income Tax, VAT & Customs cases plus objective questions — for example, the bundled sample paper includes two 10-mark multi-part tax cases plus 40 × 2-mark objective questions, while question counts vary across additional papers and custom uploads.',
    weightIntro:
      'Official ICAB Syllabus 2025 specification grid (p.42). Progress bars show rounded midpoints summing to 100% within the official ranges for visual comparison.',
    weightRows: [
      {
        area: 'Value Added Tax (VAT, SD & ToT)',
        weightPct: 32,
        weightLabel: '30–35%',
        weightSub: 'Midpoint ~32%',
        topics:
          'VAT concept/chain/planning, registration & Turnover Tax enlistment, 1st/2nd/3rd Schedules, zero-rated & deemed exports, valuation & input-output coefficient, output tax, input tax credit, increasing/decreasing adjustments, VDS/withholding VAT, tax invoices/EFD/returns/refunds/drawback/audit, Excises & Salt Act 1944.',
      },
      {
        area: 'Income Tax — Business',
        weightPct: 22,
        weightLabel: '20–25%',
        weightSub: 'Midpoint ~22%',
        topics:
          'Income from business under ITA 2023, admissible vs inadmissible expenses, capital vs revenue, depreciation/initial/amortization allowances, set-off & carry-forward of losses, tax holiday & EPZ/exemptions, TDS & Section 163 minimum tax, advance tax.',
      },
      {
        area: 'Income Tax — Individuals',
        weightPct: 17,
        weightLabel: '15–20%',
        weightSub: 'Midpoint ~17%',
        topics:
          'Heads of income (employment & perquisites, rent/annual value, agriculture, business, capital gains, financial assets, other sources), residential status, investment tax rebate/credit, minimum tax & total tax liability computation.',
      },
      {
        area: 'Customs & Excise',
        weightPct: 17,
        weightLabel: '15–20%',
        weightSub: 'Midpoint ~17%',
        topics:
          'Customs Act 2023 & Finance Ordinance 2025, NBR/Customs structure, ASYCUDA World, prohibitions (Sec. 17), key definitions & sections, Pre-Arrival Processing (PAP), Article VII GATT Valuation / Rules 2000 / Minimum Value, clearance & provisional assessment, re-assessment/auction, untrue statements, offences, penalties & adjudication.',
      },
      {
        area: 'General Principles, Administration & Ethics',
        weightPct: 12,
        weightLabel: '10–15%',
        weightSub: 'Midpoint ~12%',
        topics:
          'Objectives/types of tax, NBR & tax authorities, Appellate Tribunal, returns & lifestyle statement, assessments, recovery & refunds, appeals & references, penalties/offences/prosecutions, ICAB Code of Ethics (conflict of interest, AML, tax evasion vs avoidance).',
      },
    ],
    strategies: [
      {
        badge: 'Highest Priority',
        priority: 'high',
        share: '50–60% of marks',
        title: 'VAT & Business Income Tax',
        text: 'VAT (30–35%) + Business Income Tax (20–25%) — together over half the paper. Master net VAT payable (output tax, ITC restrictions, increasing/decreasing adjustments, VDS) and ITA 2023 business disallowances, depreciation, and Section 163 minimum tax.',
      },
      {
        badge: 'Key Secondary Pillars',
        priority: 'medium',
        share: '30–40% of marks',
        title: 'Individual Income Tax & Customs',
        text: 'Individual Income Tax (15–20%) + Customs & Excise (15–20%) — drill salary/rent/capital-gain/rebate computations and Customs Act 2023 valuation, clearance, PAP, and penalty provisions.',
      },
      {
        badge: 'Statutory & Ethics Foundation',
        priority: 'focus',
        share: '10–15% of marks',
        title: 'Administration, Appeals & Cut-Off',
        text: 'Review assessment types, appeal timelines/tiers, recovery/refunds, tax evasion vs avoidance, and latest Finance Act/Ordinance updates (3-month rule).',
      },
    ],
    coreAreas: [
      'Sources and heads of income, residential status, and scope of total income',
      'Taxable income computation, allowable deductions, exemptions, and tax rebates',
      'Tax deduction at source (TDS), advance tax, return filing, and assessments',
      'VAT & Supplementary Duty framework, registration thresholds, and tax invoices',
      'Input tax credit eligibility, rebates, Mushak compliance, and zero-rated supplies',
      'Penalties, appeals, revisions, and statutory deadlines under Bangladesh tax law',
    ],
    prepTip:
      'Check multi-part tax cases carefully for partial-credit lines and verify statutory rates against the latest Finance Act applicable to your exam sitting.',
    ctaLabel: 'Start Taxation Mock Exam →',
  },
];

export const GUIDE_FEATURES: readonly GuideFeatureItem[] = [
  {
    title: 'Six CA question formats',
    text: 'Single-Choice, selection-capped Multiple-Response, Multi-Part, Select-Blank dropdowns, strict Numeric Entry, and split-pane Scenario Pro-forma Statements.',
  },
  {
    title: 'Exam discipline',
    text: 'Wall-clock countdown timer (capped at 120 minutes), reversible question Flags, built-in calculator, refresh-safe progress recovery, and Answer Isolation until submission.',
  },
  {
    title: 'Instant review & lookup',
    text: 'Marks-weighted accuracy, section/subject breakdowns, local Attempt History, Retry Attempt for wrong/partial/unanswered items, and hover/select dictionary lookup during answer review.',
  },
  {
    title: '7-course live leaderboard',
    text: 'Server-graded one-time attempt tokens, 33%+ qualification, Course Overall cumulative marks-weighted rankings across official papers, plus per-exam and custom exam rankings.',
  },
  {
    title: 'Custom exam uploads',
    text: 'Built-in Google Gemini extraction prompts (with or without answer keys) for importing ICAB papers or question banks as JSON.',
  },
];

export const GUIDE_FAQS: readonly GuideFaqItem[] = [
  {
    question: 'What is CA Exam Engine?',
    answer:
      'CA Exam Engine (https://caexam.pages.dev) is a free computer-based mock exam and practice platform designed for Chartered Accountancy (ICAB Certificate Level) students in Bangladesh. It provides timed mock tests, instant answer review with explanations, an answer-review dictionary lookup, live 7-course leaderboards, and custom exam uploads.',
  },
  {
    question: 'Is CA Exam Engine free for CA students in Bangladesh?',
    answer:
      'Yes. CA Exam Engine is completely free to use with no subscription, registration fee, or paywall. Students simply enter a display name before starting an exam to track their scores on the live course leaderboard.',
  },
  {
    question: 'Is CA Exam Engine affiliated with ICAB?',
    answer:
      'No. CA Exam Engine is an independent community-built mock test platform and is not affiliated with, endorsed by, or officially operated by the Institute of Chartered Accountants of Bangladesh (ICAB).',
  },
  {
    question: 'Which ICAB Certificate Level subjects are included?',
    answer:
      'All seven ICAB Certificate Level subjects are included: Accounting, Assurance, Business, Technology & Finance (BTF), Business Law, Information Technology (IT), Management Information (MGT), and Principles of Taxation. Subject guides reflect ICAB Syllabus 2025 updates including sustainability/ESG and IFRS S1/S2 disclosures, Public Financial Management, double materiality, the Digital Finance Ecosystem, Income Tax Act 2023, and Customs Act 2023.',
  },
  {
    question: 'What are the exam marks, timings, and formats across subjects?',
    answer:
      'All CA Exam Engine Certificate Level exams follow a 100-mark blueprint with a 90-minute default timer, except Business Law (100 marks / 60 minutes blueprint; the bundled sample practice set has 47 questions / 94 marks in 60 minutes) and Information Technology (50 marks, 60 minutes). Question counts vary across Level 1–3, Final, and custom uploaded papers. Note that the Business Law main ICAB exam is held in written format (not MCQ) under a 100-mark, 60-minute blueprint with ICAB Syllabus 2025 proportional Act weights of 30%/30%/20%/20% (15/15/10/10 across the Companies Act, Contract & Sale of Goods Acts, Negotiable Instruments Act, and Partnership Act).',
  },
  {
    question: 'How does the Information Technology (IT) main exam differ from the practice sets?',
    answer:
      'The main ICAB Information Technology exam is based on 25 MCQs only (50 marks, 60 minutes). CA Exam Engine includes Introductory, Intermediate, and Final IT practice sets (50 marks, 60 minutes) with varying question counts so students can build stronger syllabus coverage before sitting the real exam.',
  },
  {
    question: 'How does the 7-course live leaderboard work?',
    answer:
      'Scores of 33% or higher on full server-graded (non-retry) attempts automatically update the live leaderboard. Each course offers a Course Overall cumulative marks-weighted ranking across official exams, plus individual per-exam leaderboards and standalone rankings for user-uploaded custom exams.',
  },
  {
    question: 'Can students upload their own custom CA practice exams?',
    answer:
      'Yes. Click Add Exam on CA Exam Engine to open the two-mode Google Gemini prompt workflow (Without Answers or With Answers), generate a valid JSON exam file, and upload or paste it so other students can attempt it with your author attribution.',
  },
];

const GUIDE_SUBJECT_MAP: ReadonlyMap<string, SubjectGuideData> = new Map(
  GUIDE_SUBJECTS.map((subject) => [subject.slug, subject])
);

export function getSubjectGuideBySlug(
  slug: string | null | undefined
): SubjectGuideData | undefined {
  if (!slug) return undefined;
  return GUIDE_SUBJECT_MAP.get(slug.trim().toLowerCase());
}
