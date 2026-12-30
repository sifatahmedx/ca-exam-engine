export interface GlossaryEntry {
  term: string;
  fullForm?: string;
  category: string;
  definition: string;
  strictCategory?: boolean;
}

const RAW_GLOSSARY_ENTRIES: GlossaryEntry[] = [
  // Information Technology
  {
    term: 'ERP',
    fullForm: 'Enterprise Resource Planning',
    category: 'Information Technology',
    definition:
      'Integrated software that manages core business processes such as accounting, procurement, inventory, HR, and manufacturing on a shared database.',
  },
  {
    term: 'EAI',
    fullForm: 'Enterprise Application Integration',
    category: 'Information Technology',
    definition:
      'Software and architectural frameworks that connect separate front-office and back-office business applications so they share data and workflows seamlessly.',
  },
  {
    term: 'CRM',
    fullForm: 'Customer Relationship Management',
    category: 'Information Technology',
    definition:
      'Systems used to manage interactions with current and potential customers, covering sales pipelines, marketing, and customer service.',
  },
  {
    term: 'SCM',
    fullForm: 'Supply Chain Management',
    category: 'Information Technology',
    definition:
      'Coordination and software management of the flow of goods, information, and finances from suppliers through production to end customers.',
  },
  {
    term: 'TPS',
    fullForm: 'Transaction Processing System',
    category: 'Information Technology',
    definition:
      'An operational information system that captures, validates, and records routine day-to-day business transactions such as sales and payroll.',
  },
  {
    term: 'MIS',
    fullForm: 'Management Information System',
    category: 'Information Technology',
    definition:
      'A system that summarizes routine operational data into structured reports to help middle managers monitor performance and make tactical decisions.',
  },
  {
    term: 'DSS',
    fullForm: 'Decision Support System',
    category: 'Information Technology',
    definition:
      'An interactive analytical tool combining data and models to help managers solve semi-structured and unstructured decisions.',
  },
  {
    term: 'EIS',
    fullForm: 'Executive Information System',
    category: 'Information Technology',
    definition:
      'A senior-management reporting system providing high-level dashboards, KPIs, and external market trends for strategic decision-making.',
  },
  {
    term: 'ESS',
    fullForm: 'Executive Support System',
    category: 'Information Technology',
    definition:
      'A strategic-level information system that aggregates internal summaries and external data to support long-term decisions by senior executives.',
  },
  {
    term: 'OAS',
    fullForm: 'Office Automation System',
    category: 'Information Technology',
    definition:
      'Productivity tools such as email, word processing, spreadsheets, and scheduling apps that streamline routine administrative work.',
  },
  {
    term: 'KMS',
    fullForm: 'Knowledge Management System',
    category: 'Information Technology',
    definition:
      'Systems used to capture, store, organize, and share organizational expertise, best practices, and institutional documents.',
  },
  {
    term: 'BI',
    fullForm: 'Business Intelligence',
    category: 'Information Technology',
    definition:
      'Tools and techniques that transform raw business data into dashboards, reports, and insights to guide management decisions.',
  },
  {
    term: 'DBMS',
    fullForm: 'Database Management System',
    category: 'Information Technology',
    definition:
      'Software that creates, secures, maintains, and enables querying of structured databases while ensuring data integrity and concurrency.',
  },
  {
    term: 'RDBMS',
    fullForm: 'Relational Database Management System',
    category: 'Information Technology',
    definition:
      'A database system that stores data in related tables with rows and columns, using primary and foreign keys to maintain consistency.',
  },
  {
    term: 'SQL',
    fullForm: 'Structured Query Language',
    category: 'Information Technology',
    definition:
      'The standard programming language used to query, insert, update, delete, and manage data inside relational databases.',
  },
  {
    term: 'API',
    fullForm: 'Application Programming Interface',
    category: 'Information Technology',
    definition:
      'A defined set of rules and endpoints that allows different software applications to communicate and exchange data reliably.',
  },
  {
    term: 'EDI',
    fullForm: 'Electronic Data Interchange',
    category: 'Information Technology',
    definition:
      'Automated computer-to-computer exchange of standard business documents (such as purchase orders and invoices) between trading partners.',
  },
  {
    term: 'XML',
    fullForm: 'Extensible Markup Language',
    category: 'Information Technology',
    definition:
      'A structured, human- and machine-readable markup format commonly used to represent and transfer data across systems.',
  },
  {
    term: 'JSON',
    fullForm: 'JavaScript Object Notation',
    category: 'Information Technology',
    definition:
      'A lightweight, text-based data interchange format using key-value pairs and arrays, widely used by web APIs.',
  },
  {
    term: 'HTML',
    fullForm: 'HyperText Markup Language',
    category: 'Information Technology',
    definition:
      'The standard markup language used to structure content and elements displayed on web pages.',
  },
  {
    term: 'HTTP',
    fullForm: 'Hypertext Transfer Protocol',
    category: 'Information Technology',
    definition:
      'The foundational protocol used by web browsers and servers to request and transmit web resources.',
  },
  {
    term: 'HTTPS',
    fullForm: 'Hypertext Transfer Protocol Secure',
    category: 'Information Technology',
    definition:
      'The encrypted version of HTTP using TLS/SSL to protect data transmitted between a browser and a web server.',
  },
  {
    term: 'LAN',
    fullForm: 'Local Area Network',
    category: 'Information Technology',
    definition:
      'A network connecting computers and devices within a limited geographic area such as an office, building, or campus.',
  },
  {
    term: 'WAN',
    fullForm: 'Wide Area Network',
    category: 'Information Technology',
    definition:
      'A telecommunications network that connects LANs across large geographic distances, such as cities, countries, or globally.',
  },
  {
    term: 'MAN',
    fullForm: 'Metropolitan Area Network',
    category: 'Information Technology',
    definition:
      'A high-speed network spanning a city or metropolitan region, larger than a LAN but smaller than a WAN.',
  },
  {
    term: 'VPN',
    fullForm: 'Virtual Private Network',
    category: 'Information Technology',
    definition:
      'An encrypted tunnel over a public network (such as the internet) enabling secure remote access to a private corporate network.',
  },
  {
    term: 'SSL',
    fullForm: 'Secure Sockets Layer',
    category: 'Information Technology',
    definition:
      'A legacy cryptographic protocol (succeeded by TLS) that secures network communications with encryption and certificates.',
  },
  {
    term: 'TLS',
    fullForm: 'Transport Layer Security',
    category: 'Information Technology',
    definition:
      'The modern cryptographic protocol that encrypts data in transit over the internet, powering HTTPS websites and secure APIs.',
  },
  {
    term: 'DNS',
    fullForm: 'Domain Name System',
    category: 'Information Technology',
    definition:
      'The internet directory service that translates human-readable domain names (like example.com) into numeric IP addresses.',
  },
  {
    term: 'IP',
    fullForm: 'Internet Protocol',
    category: 'Information Technology',
    definition:
      'The addressing and routing rules that identify devices and deliver data packets across networks.',
  },
  {
    term: 'CPU',
    fullForm: 'Central Processing Unit',
    category: 'Information Technology',
    definition:
      'The primary processor of a computer that executes instructions and performs arithmetic and logical operations.',
  },
  {
    term: 'RAM',
    fullForm: 'Random Access Memory',
    category: 'Information Technology',
    definition:
      'Volatile high-speed memory that temporarily holds active programs and data while a computer is running.',
  },
  {
    term: 'ROM',
    fullForm: 'Read-Only Memory',
    category: 'Information Technology',
    definition:
      'Non-volatile memory storing permanent startup instructions or firmware that remain intact when power is turned off.',
  },
  {
    term: 'SSD',
    fullForm: 'Solid-State Drive',
    category: 'Information Technology',
    definition:
      'A fast, durable storage device that uses flash memory with no moving mechanical parts.',
  },
  {
    term: 'BIOS',
    fullForm: 'Basic Input/Output System',
    category: 'Information Technology',
    definition:
      'Low-level firmware that initializes hardware components during boot and hands control to the operating system.',
  },
  {
    term: 'OS',
    fullForm: 'Operating System',
    category: 'Information Technology',
    definition:
      'Core system software (such as Windows, macOS, or Linux) that manages hardware resources and provides services to applications.',
  },
  {
    term: 'GUI',
    fullForm: 'Graphical User Interface',
    category: 'Information Technology',
    definition:
      'A visual interface using windows, icons, menus, and pointers so users can interact with software without typing commands.',
  },
  {
    term: 'SaaS',
    fullForm: 'Software as a Service',
    category: 'Information Technology',
    definition:
      'Cloud-hosted software delivered over the internet on a subscription basis without local installation or server maintenance.',
  },
  {
    term: 'PaaS',
    fullForm: 'Platform as a Service',
    category: 'Information Technology',
    definition:
      'A cloud environment providing runtime, databases, and tools so developers can build and deploy apps without managing servers.',
  },
  {
    term: 'IaaS',
    fullForm: 'Infrastructure as a Service',
    category: 'Information Technology',
    definition:
      'On-demand cloud computing infrastructure (virtual machines, storage, networking) rented on a pay-as-you-go basis.',
  },
  {
    term: 'B2B',
    fullForm: 'Business-to-Business',
    category: 'Information Technology',
    definition:
      'Commercial transactions or e-commerce conducted directly between businesses rather than with individual consumers.',
  },
  {
    term: 'B2C',
    fullForm: 'Business-to-Consumer',
    category: 'Information Technology',
    definition:
      'Sales and e-commerce transactions in which businesses sell goods or services directly to individual end consumers.',
  },
  {
    term: 'C2C',
    fullForm: 'Consumer-to-Consumer',
    category: 'Information Technology',
    definition:
      'Online marketplaces or transactions where private individuals buy and sell goods or services directly to each other.',
  },
  {
    term: 'IoT',
    fullForm: 'Internet of Things',
    category: 'Information Technology',
    definition:
      'A network of physical devices embedded with sensors and connectivity that collect and exchange data over the internet.',
  },
  {
    term: 'SLA',
    fullForm: 'Service Level Agreement',
    category: 'Information Technology',
    definition:
      'A formal contract between a service provider and customer defining guaranteed uptime, response times, and support standards.',
  },
  {
    term: 'BCP',
    fullForm: 'Business Continuity Plan',
    category: 'Information Technology',
    definition:
      'A documented strategy enabling an organization to maintain or quickly resume critical operations during and after a major disruption.',
  },
  {
    term: 'DRP',
    fullForm: 'Disaster Recovery Plan',
    category: 'Information Technology',
    definition:
      'IT-focused procedures and backups designed to restore systems, applications, and data after an outage, cyberattack, or disaster.',
  },
  {
    term: 'RTO',
    fullForm: 'Recovery Time Objective',
    category: 'Information Technology',
    definition:
      'The maximum acceptable amount of time an IT system or business process can remain down after a disruption.',
  },
  {
    term: 'RPO',
    fullForm: 'Recovery Point Objective',
    category: 'Information Technology',
    definition:
      'The maximum acceptable period of data loss measured in time between the last backup and a disruptive event.',
  },
  {
    term: 'DDoS',
    fullForm: 'Distributed Denial-of-Service',
    category: 'Information Technology',
    definition:
      'A cyberattack that floods a server or network with traffic from many compromised sources to make it unavailable to legitimate users.',
  },
  {
    term: 'MFA',
    fullForm: 'Multi-Factor Authentication',
    category: 'Information Technology',
    definition:
      'A security control requiring two or more independent verification factors (such as password, authenticator code, or biometrics) to sign in.',
  },
  {
    term: 'BYOD',
    fullForm: 'Bring Your Own Device',
    category: 'Information Technology',
    definition:
      'A workplace policy allowing employees to use personal laptops, tablets, or smartphones for work, introducing convenience and security risks.',
  },
  {
    term: 'IT',
    fullForm: 'Information Technology',
    category: 'Information Technology',
    definition:
      'The use of computers, networks, storage, and software to create, process, store, secure, and exchange electronic data.',
  },

  // Accounting
  {
    term: 'ICAB',
    fullForm: 'Institute of Chartered Accountants of Bangladesh',
    category: 'Accounting',
    definition:
      'The national professional accountancy body of Bangladesh responsible for regulating chartered accountants, examinations, and auditing standards.',
  },
  {
    term: 'IFRS',
    fullForm: 'International Financial Reporting Standards',
    category: 'Accounting',
    definition:
      'Global accounting standards issued by the IASB to ensure transparent, comparable, and reliable financial statements worldwide.',
  },
  {
    term: 'IAS',
    fullForm: 'International Accounting Standards',
    category: 'Accounting',
    definition:
      'Earlier international financial reporting standards issued by the IASC and adopted (alongside IFRS) by the IASB.',
  },
  {
    term: 'IASB',
    fullForm: 'International Accounting Standards Board',
    category: 'Accounting',
    definition:
      'The independent standard-setting body within the IFRS Foundation responsible for developing and publishing IFRS standards.',
  },
  {
    term: 'IFAC',
    fullForm: 'International Federation of Accountants',
    category: 'Accounting',
    definition:
      'The global organization for the accountancy profession supporting high-quality international auditing, ethics, and education standards.',
  },
  {
    term: 'GAAP',
    fullForm: 'Generally Accepted Accounting Principles',
    category: 'Accounting',
    definition:
      'The common set of accounting rules, concepts, and conventions governing how financial statements are prepared and presented.',
  },
  {
    term: 'SOFP',
    fullForm: 'Statement of Financial Position',
    category: 'Accounting',
    definition:
      'Also known as the balance sheet, it reports an entity’s assets, liabilities, and equity at a specific reporting date.',
  },
  {
    term: 'SPL',
    fullForm: 'Statement of Profit or Loss',
    category: 'Accounting',
    definition:
      'Reports an entity’s revenue, expenses, and resulting profit or loss over a specific accounting period.',
  },
  {
    term: 'SOCE',
    fullForm: 'Statement of Changes in Equity',
    category: 'Accounting',
    definition:
      'Reconciles movements in share capital, reserves, and retained earnings between the opening and closing reporting dates.',
  },
  {
    term: 'SCF',
    fullForm: 'Statement of Cash Flows',
    category: 'Accounting',
    definition:
      'Summarizes cash inflows and outflows during a period classified into operating, investing, and financing activities.',
  },
  {
    term: 'NRV',
    fullForm: 'Net Realisable Value',
    category: 'Accounting',
    definition:
      'Estimated selling price in the ordinary course of business less estimated costs of completion and costs necessary to make the sale.',
  },
  {
    term: 'COGS',
    fullForm: 'Cost of Goods Sold',
    category: 'Accounting',
    definition:
      'The direct cost of producing or purchasing inventory items that were sold during the accounting period.',
  },
  {
    term: 'FIFO',
    fullForm: 'First-In, First-Out',
    category: 'Accounting',
    definition:
      'An inventory valuation method assuming the oldest items purchased or produced are sold first, leaving newest items in closing inventory.',
  },
  {
    term: 'LIFO',
    fullForm: 'Last-In, First-Out',
    category: 'Accounting',
    definition:
      'An inventory method assuming the most recently purchased items are sold first. LIFO is not permitted under IAS 2 / IFRS.',
  },
  {
    term: 'AVCO',
    fullForm: 'Average Cost (Weighted Average)',
    category: 'Accounting',
    definition:
      'An inventory valuation method that prices both issues and closing inventory using the weighted average cost of available units.',
  },
  {
    term: 'PPE',
    fullForm: 'Property, Plant and Equipment',
    category: 'Accounting',
    definition:
      'Tangible non-current assets held for use in production, supply of goods/services, rental, or administration over more than one period (IAS 16).',
  },
  {
    term: 'ROU',
    fullForm: 'Right-of-Use Asset',
    category: 'Accounting',
    definition:
      'An asset representing a lessee’s right to use a leased item over the lease term, recognized under IFRS 16.',
  },
  {
    term: 'CGU',
    fullForm: 'Cash-Generating Unit',
    category: 'Accounting',
    definition:
      'The smallest identifiable group of assets that generates largely independent cash inflows, used for impairment testing under IAS 36.',
  },
  {
    term: 'ECL',
    fullForm: 'Expected Credit Loss',
    category: 'Accounting',
    definition:
      'Probability-weighted estimate of credit losses over the expected life or 12 months of a financial asset under IFRS 9.',
  },
  {
    term: 'OCI',
    fullForm: 'Other Comprehensive Income',
    category: 'Accounting',
    definition:
      'Items of income and expense (such as revaluation surpluses) recognized outside profit or loss as required or permitted by IFRS.',
  },
  {
    term: 'EPS',
    fullForm: 'Earnings Per Share',
    category: 'Accounting',
    definition:
      'Profit attributable to ordinary shareholders divided by the weighted average number of ordinary shares in issue (IAS 33).',
  },
  {
    term: 'DR',
    fullForm: 'Debit',
    category: 'Accounting',
    definition:
      'A double-entry entry on the left side of a T-account that increases assets/expenses and decreases liabilities, equity, or income.',
  },
  {
    term: 'CR',
    fullForm: 'Credit',
    category: 'Accounting',
    definition:
      'A double-entry entry on the right side of a T-account that increases liabilities/equity/income and decreases assets or expenses.',
  },
  {
    term: 'TB',
    fullForm: 'Trial Balance',
    category: 'Accounting',
    definition:
      'A list of all general ledger account balances at a point in time verifying that total debits equal total credits.',
  },
  {
    term: 'FOB',
    fullForm: 'Free On Board',
    category: 'Accounting',
    definition:
      'A shipping term indicating risk and title pass to the buyer once goods are loaded onto the carrier at the port of shipment.',
  },
  {
    term: 'CIF',
    fullForm: 'Cost, Insurance and Freight',
    category: 'Accounting',
    definition:
      'A trade term where the seller pays cost, insurance, and freight to bring goods to the destination port.',
  },
  {
    term: 'LC',
    fullForm: 'Letter of Credit',
    category: 'Accounting',
    definition:
      'A bank-issued guarantee assuring a seller that payment will be made once required shipping documents are presented.',
  },
  {
    term: 'BDT',
    fullForm: 'Bangladeshi Taka',
    category: 'Accounting',
    definition:
      'Bangladeshi Taka — official currency of Bangladesh, widely used in ICAB financial statements and tax computations.',
  },
  {
    term: 'R&D',
    fullForm: 'Research and Development',
    category: 'Accounting',
    definition:
      'Research activities (expensed as incurred) and development activities (capitalized as an intangible asset once IAS 38 recognition criteria are met).',
  },
  {
    term: 'A/R',
    fullForm: 'Accounts Receivable',
    category: 'Accounting',
    definition:
      'Amounts owed to an entity by customers for goods sold or services rendered on credit, recognized as a current asset.',
  },

  // Assurance
  {
    term: 'ISA',
    fullForm: 'International Standards on Auditing',
    category: 'Assurance',
    definition:
      'Professional standards issued by the IAASB governing the conduct of independent financial statement audits.',
  },
  {
    term: 'ISQM',
    fullForm: 'International Standard on Quality Management',
    category: 'Assurance',
    definition:
      'Standards requiring audit firms to design and operate a system of quality management for assurance engagements.',
  },
  {
    term: 'COSO',
    fullForm: 'Committee of Sponsoring Organizations',
    category: 'Assurance',
    definition:
      'Widely adopted internal control framework covering control environment, risk assessment, control activities, information, and monitoring.',
  },
  {
    term: 'SOX',
    fullForm: 'Sarbanes-Oxley Act',
    category: 'Assurance',
    definition:
      'US corporate governance legislation enacted to strengthen internal controls over financial reporting and auditor independence.',
  },
  {
    term: 'CAE',
    fullForm: 'Chief Audit Executive',
    category: 'Assurance',
    definition:
      'The senior executive responsible for leading an organization’s internal audit function and reporting to the audit committee.',
  },
  {
    term: 'KYC',
    fullForm: 'Know Your Customer',
    category: 'Assurance',
    definition:
      'Client identity verification and due-diligence procedures required to prevent fraud, money laundering, and financial crime.',
  },
  {
    term: 'AML',
    fullForm: 'Anti-Money Laundering',
    category: 'Assurance',
    definition:
      'Laws, controls, and reporting procedures designed to prevent concealing illegally obtained funds as legitimate income.',
  },
  {
    term: 'CAAT',
    fullForm: 'Computer-Assisted Audit Technique',
    category: 'Assurance',
    definition:
      'Audit software tools (such as test data or data analytics) used to examine electronic accounting records and controls efficiently.',
  },
  {
    term: 'CAATS',
    fullForm: 'Computer-Assisted Audit Techniques',
    category: 'Assurance',
    definition:
      'Audit software tools (such as test data or generalized audit software) used to test electronic records and automated controls.',
  },
  {
    term: 'IA',
    fullForm: 'Internal Audit',
    category: 'Assurance',
    definition:
      'An independent, objective assurance and consulting activity evaluating risk management, internal controls, and governance.',
  },
  {
    term: 'KPI',
    fullForm: 'Key Performance Indicator',
    category: 'Assurance',
    definition:
      'A quantifiable measure used by management to track progress toward strategic, operational, or financial targets.',
  },

  // Business, Technology & Finance
  {
    term: 'WACC',
    fullForm: 'Weighted Average Cost of Capital',
    category: 'Business, Technology & Finance',
    definition:
      'The blended average rate of return a company must earn on its investments to satisfy all providers of debt and equity finance.',
  },
  {
    term: 'NPV',
    fullForm: 'Net Present Value',
    category: 'Business, Technology & Finance',
    definition:
      'Present value of a project’s expected future cash inflows minus the initial cash outflow; positive NPV indicates value creation.',
  },
  {
    term: 'IRR',
    fullForm: 'Internal Rate of Return',
    category: 'Business, Technology & Finance',
    definition:
      'The discount rate at which a project’s net present value (NPV) equals zero.',
  },
  {
    term: 'ARR',
    fullForm: 'Accounting Rate of Return',
    category: 'Business, Technology & Finance',
    definition:
      'Average annual accounting profit expressed as a percentage of initial or average investment.',
  },
  {
    term: 'ROCE',
    fullForm: 'Return on Capital Employed',
    category: 'Business, Technology & Finance',
    definition:
      'Profit before interest and tax (PBIT) divided by capital employed (total assets less current liabilities), measuring efficiency.',
  },
  {
    term: 'ROE',
    fullForm: 'Return on Equity',
    category: 'Business, Technology & Finance',
    definition:
      'Net profit attributable to shareholders expressed as a percentage of shareholders’ equity.',
  },
  {
    term: 'ROI',
    fullForm: 'Return on Investment',
    category: 'Business, Technology & Finance',
    definition:
      'Net gain or profit generated by an investment expressed as a percentage of the investment’s cost.',
  },
  {
    term: 'EBIT',
    fullForm: 'Earnings Before Interest and Taxes',
    category: 'Business, Technology & Finance',
    definition:
      'Operating profit measuring a company’s core profitability before financing charges and income taxes.',
  },
  {
    term: 'EBITDA',
    fullForm: 'Earnings Before Interest, Taxes, Depreciation & Amortisation',
    category: 'Business, Technology & Finance',
    definition:
      'A proxy for core operating cash earnings before financing costs, taxes, and non-cash depreciation/amortisation charges.',
  },
  {
    term: 'PE',
    fullForm: 'Price-to-Earnings Ratio',
    category: 'Business, Technology & Finance',
    definition:
      'Market share price divided by earnings per share (EPS), indicating how much investors pay for each unit of earnings.',
  },
  {
    term: 'P/E',
    fullForm: 'Price-to-Earnings Ratio',
    category: 'Business, Technology & Finance',
    definition:
      'Market share price divided by earnings per share (EPS), indicating how much investors pay for each unit of earnings.',
  },
  {
    term: 'IPO',
    fullForm: 'Initial Public Offering',
    category: 'Business, Technology & Finance',
    definition:
      'The first time a private company offers its shares to the public and lists on a stock exchange.',
  },
  {
    term: 'SWOT',
    fullForm: 'Strengths, Weaknesses, Opportunities, Threats',
    category: 'Business, Technology & Finance',
    definition:
      'A strategic planning framework analyzing internal capabilities (strengths/weaknesses) and external factors (opportunities/threats).',
  },
  {
    term: 'PESTEL',
    fullForm: 'Political, Economic, Social, Technological, Environmental, Legal',
    category: 'Business, Technology & Finance',
    definition:
      'A macro-environmental scanning framework identifying external forces that affect a business or industry.',
  },
  {
    term: 'BCG',
    fullForm: 'Boston Consulting Group Matrix',
    category: 'Business, Technology & Finance',
    definition:
      'A portfolio grid categorizing products by market growth and relative market share: Stars, Cash Cows, Question Marks, and Dogs.',
  },
  {
    term: 'GDP',
    fullForm: 'Gross Domestic Product',
    category: 'Business, Technology & Finance',
    definition:
      'Total monetary value of all final goods and services produced within a country’s borders during a specific period.',
  },
  {
    term: 'GNP',
    fullForm: 'Gross National Product',
    category: 'Business, Technology & Finance',
    definition:
      'Total value of goods and services produced by a country’s residents, including net income earned abroad.',
  },
  {
    term: 'CPI',
    fullForm: 'Consumer Price Index',
    category: 'Business, Technology & Finance',
    definition:
      'An economic indicator measuring average price changes over time for a basket of household goods and services (inflation).',
  },
  {
    term: 'FDI',
    fullForm: 'Foreign Direct Investment',
    category: 'Business, Technology & Finance',
    definition:
      'Long-term cross-border investment where a firm establishes or acquires a controlling stake in a business in another country.',
  },
  {
    term: 'BPR',
    fullForm: 'Business Process Re-engineering',
    category: 'Business, Technology & Finance',
    definition:
      'Fundamental redesign of core business workflows to achieve dramatic improvements in cost, quality, speed, and service.',
  },
  {
    term: 'CSR',
    fullForm: 'Corporate Social Responsibility',
    category: 'Business, Technology & Finance',
    definition:
      'A business approach integrating ethical, social, and environmental accountability into operations beyond profit maximization.',
  },
  {
    term: 'ESG',
    fullForm: 'Environmental, Social and Governance',
    category: 'Business, Technology & Finance',
    definition:
      'Criteria used by investors and stakeholders to evaluate a company’s sustainability, social impact, and governance practices.',
  },

  // Management Information
  {
    term: 'BEP',
    fullForm: 'Break-Even Point',
    category: 'Management Information',
    definition:
      'The sales volume or revenue level where total revenue equals total costs, resulting in zero profit and zero loss.',
  },
  {
    term: 'MOS',
    fullForm: 'Margin of Safety',
    category: 'Management Information',
    definition:
      'The amount by which actual or budgeted sales exceed the break-even point before the business begins making a loss.',
  },
  {
    term: 'CVP',
    fullForm: 'Cost-Volume-Profit Analysis',
    category: 'Management Information',
    definition:
      'An analytical technique examining how changes in sales volume, selling price, and fixed/variable costs affect profit.',
  },
  {
    term: 'EOQ',
    fullForm: 'Economic Order Quantity',
    category: 'Management Information',
    definition:
      'The optimal inventory order size that minimizes the combined total of annual ordering costs and inventory holding costs.',
  },
  {
    term: 'JIT',
    fullForm: 'Just-In-Time',
    category: 'Management Information',
    definition:
      'A lean inventory and production system where materials arrive only as needed in manufacturing, minimizing holding costs and waste.',
  },
  {
    term: 'TQM',
    fullForm: 'Total Quality Management',
    category: 'Management Information',
    definition:
      'An organization-wide commitment to continuous quality improvement across every process, product, and employee role.',
  },
  {
    term: 'ABC',
    fullForm: 'Activity-Based Costing',
    category: 'Management Information',
    strictCategory: true,
    definition:
      'A costing method that assigns overhead costs to products based on the specific activities and cost drivers they consume.',
  },
  {
    term: 'MRP',
    fullForm: 'Material Requirements Planning',
    category: 'Management Information',
    definition:
      'A production-planning system that calculates materials and components needed for manufacturing schedules and triggers timely orders.',
  },
  {
    term: 'OPEX',
    fullForm: 'Operating Expenditure',
    category: 'Management Information',
    definition:
      'Day-to-day recurring expenses required to run a business, such as rent, utilities, salaries, and routine maintenance.',
  },
  {
    term: 'CAPEX',
    fullForm: 'Capital Expenditure',
    category: 'Management Information',
    definition:
      'Funds spent to acquire, upgrade, or extend long-term physical assets such as buildings, machinery, or equipment.',
  },

  // Principles of Taxation
  {
    term: 'VAT',
    fullForm: 'Value Added Tax',
    category: 'Principles of Taxation',
    definition:
      'An indirect consumption tax charged at each stage of production or supply on the value added to goods and services.',
  },
  {
    term: 'AIT',
    fullForm: 'Advance Income Tax',
    category: 'Principles of Taxation',
    definition:
      'Income tax collected or paid in advance during the income year (such as on imports or quarterly instalments) and credited at assessment.',
  },
  {
    term: 'TDS',
    fullForm: 'Tax Deducted at Source',
    category: 'Principles of Taxation',
    definition:
      'Tax withheld by the payer when making specified payments (e.g., salaries, rent, contracts) and remitted directly to the tax authority.',
  },
  {
    term: 'VDS',
    fullForm: 'VAT Deducted at Source',
    category: 'Principles of Taxation',
    definition:
      'Withholding of applicable VAT by designated buyers or authorities at the time of payment to a supplier.',
  },
  {
    term: 'CGT',
    fullForm: 'Capital Gains Tax',
    category: 'Principles of Taxation',
    definition:
      'Tax payable on the profit realized from selling or transferring a capital asset such as land, buildings, or shares.',
  },
  {
    term: 'NBR',
    fullForm: 'National Board of Revenue',
    category: 'Principles of Taxation',
    definition:
      'The apex tax administration authority in Bangladesh responsible for collecting income tax, VAT, and customs duties.',
  },
  {
    term: 'TIN',
    fullForm: 'Taxpayer Identification Number',
    category: 'Principles of Taxation',
    definition:
      'A unique 12-digit e-TIN issued by the NBR to identify taxpayers for filing returns and withholding compliance.',
  },
  {
    term: 'BIN',
    fullForm: 'Business Identification Number',
    category: 'Principles of Taxation',
    definition:
      'A unique VAT registration number issued by the NBR under the Value Added Tax and Supplementary Duty Act.',
  },
  {
    term: 'SD',
    fullForm: 'Supplementary Duty',
    category: 'Principles of Taxation',
    definition:
      'An additional indirect tax imposed on specified luxury, non-essential, or demerit goods and services in Bangladesh.',
  },
  {
    term: 'SRO',
    fullForm: 'Statutory Regulatory Order',
    category: 'Principles of Taxation',
    definition:
      'Official government gazette notifications issued to announce tax exemptions, rate changes, or procedural rules.',
  },
  {
    term: 'AT',
    fullForm: 'Advance Tax',
    category: 'Principles of Taxation',
    definition:
      'Advance VAT collected at the import stage in Bangladesh, generally creditable against output VAT liability.',
  },
  {
    term: 'ITA',
    fullForm: 'Income Tax Act',
    category: 'Principles of Taxation',
    definition:
      'The primary statute governing assessment, rates, exemptions, deductions, and administration of income tax in Bangladesh.',
  },

  // Law
  {
    term: 'BSEC',
    fullForm: 'Bangladesh Securities and Exchange Commission',
    category: 'Law',
    definition:
      'The capital market regulator in Bangladesh supervising stock exchanges, listed companies, brokers, and investor protection.',
  },
  {
    term: 'RJSC',
    fullForm: 'Registrar of Joint Stock Companies and Firms',
    category: 'Law',
    definition:
      'The statutory government authority that incorporates and maintains records for companies, partnerships, and societies in Bangladesh.',
  },
  {
    term: 'MOA',
    fullForm: 'Memorandum of Association',
    category: 'Law',
    definition:
      'The constitutional charter defining a company’s name, registered office, objectives, capital, and limited liability scope.',
  },
  {
    term: 'AOA',
    fullForm: 'Articles of Association',
    category: 'Law',
    definition:
      'Internal rules and regulations governing a company’s management, directors’ powers, share transfers, and shareholder meetings.',
  },
  {
    term: 'AGM',
    fullForm: 'Annual General Meeting',
    category: 'Law',
    definition:
      'Mandatory yearly shareholder meeting to approve financial statements, declare dividends, appoint auditors, and elect directors.',
  },
  {
    term: 'EGM',
    fullForm: 'Extraordinary General Meeting',
    category: 'Law',
    definition:
      'A special general meeting of shareholders convened outside the AGM schedule to address urgent corporate matters.',
  },
  {
    term: 'LLP',
    fullForm: 'Limited Liability Partnership',
    category: 'Law',
    definition:
      'A partnership structure where partners enjoy limited personal liability for the firm’s debts and obligations.',
  },
  {
    term: 'PLC',
    fullForm: 'Public Limited Company',
    category: 'Law',
    definition:
      'A company whose shares may be offered to the general public, subject to higher statutory transparency and minimum capital rules.',
  },
  {
    term: 'ADR',
    fullForm: 'Alternative Dispute Resolution',
    category: 'Law',
    definition:
      'Out-of-court dispute settlement methods such as arbitration, mediation, and conciliation that save time and legal costs.',
  },

  // Additional ICAB Exam Acronyms — Governance, Business & Finance
  {
    term: 'NRC',
    fullForm: 'Nomination and Remuneration Committee',
    category: 'Business, Technology & Finance',
    definition:
      'A board sub-committee (composed of non-executive directors and chaired by an independent director under BSEC Corporate Governance Code) that sets nomination criteria and remuneration policy for directors and senior executives.',
  },
  {
    term: 'NED',
    fullForm: 'Non-Executive Director',
    category: 'Business, Technology & Finance',
    definition:
      'A member of a company’s board who is not part of day-to-day executive management, providing independent oversight, governance, and strategic challenge.',
  },
  {
    term: 'CEO',
    fullForm: 'Chief Executive Officer',
    category: 'Business, Technology & Finance',
    definition:
      'The highest-ranking executive responsible for overall corporate operations, strategy execution, and reporting to the board of directors.',
  },
  {
    term: 'CFO',
    fullForm: 'Chief Financial Officer',
    category: 'Business, Technology & Finance',
    definition:
      'The senior executive overseeing financial planning, reporting, treasury, risk management, and internal financial controls.',
  },
  {
    term: 'COO',
    fullForm: 'Chief Operating Officer',
    category: 'Business, Technology & Finance',
    definition:
      'The senior executive responsible for day-to-day operational management and executing the organization’s business plan.',
  },
  {
    term: 'MD',
    fullForm: 'Managing Director',
    category: 'Business, Technology & Finance',
    definition:
      'The chief executive officer or senior board director entrusted with substantial powers of management over a company’s daily affairs.',
  },
  {
    term: 'BOD',
    fullForm: 'Board of Directors',
    category: 'Business, Technology & Finance',
    definition:
      'The elected governing body of a company responsible for strategic direction, oversight of management, and protecting shareholders’ interests.',
  },
  {
    term: 'DSE',
    fullForm: 'Dhaka Stock Exchange',
    category: 'Business, Technology & Finance',
    definition:
      'The primary stock exchange of Bangladesh where shares, bonds, and listed securities are traded under BSEC supervision.',
  },
  {
    term: 'CSE',
    fullForm: 'Chittagong Stock Exchange',
    category: 'Business, Technology & Finance',
    definition:
      'The second stock exchange of Bangladesh, providing an electronic trading platform for listed equity and debt securities.',
  },
  {
    term: 'BB',
    fullForm: 'Bangladesh Bank',
    category: 'Business, Technology & Finance',
    definition:
      'The central bank of Bangladesh responsible for monetary policy, banking supervision, foreign exchange reserves, and currency issuance.',
  },
  {
    term: 'FRC',
    fullForm: 'Financial Reporting Council',
    category: 'Accounting',
    definition:
      'The statutory regulatory authority overseeing financial reporting standards, auditing standards, and public interest entity auditors in Bangladesh.',
  },
  {
    term: 'BIDA',
    fullForm: 'Bangladesh Investment Development Authority',
    category: 'Business, Technology & Finance',
    definition:
      'The principal government agency responsible for promoting and facilitating domestic and foreign private investment in Bangladesh.',
  },
  {
    term: 'ICAEW',
    fullForm: 'Institute of Chartered Accountants in England and Wales',
    category: 'Accounting',
    definition:
      'A leading global professional accountancy body whose syllabus and technical framework underpin ICAB’s Certificate Level curriculum.',
  },
  {
    term: 'CMA',
    fullForm: 'Cost and Management Accountant',
    category: 'Management Information',
    definition:
      'A professional accountant specializing in cost control, budgeting, performance measurement, and internal management decision-making.',
  },
  {
    term: 'CA',
    fullForm: 'Chartered Accountant',
    category: 'Accounting',
    definition:
      'A professionally qualified accountant certified by a national institute (such as ICAB) to audit financial statements and provide tax/advisory services.',
  },
  {
    term: 'BTF',
    fullForm: 'Business, Technology and Finance',
    category: 'Business, Technology & Finance',
    definition:
      'An ICAB Certificate Level course covering business strategy, corporate governance, economics, technology, and financial management.',
  },
  {
    term: 'PED',
    fullForm: 'Price Elasticity of Demand',
    category: 'Business, Technology & Finance',
    definition:
      'Measures the responsiveness of quantity demanded of a good to a percentage change in its price.',
  },
  {
    term: 'FMCG',
    fullForm: 'Fast-Moving Consumer Goods',
    category: 'Business, Technology & Finance',
    definition:
      'Everyday consumer products (such as food, beverages, and toiletries) that sell quickly at relatively low unit cost.',
  },
  {
    term: 'SMART',
    fullForm: 'Specific, Measurable, Achievable, Relevant, Time-bound',
    category: 'Business, Technology & Finance',
    definition:
      'A goal-setting framework ensuring business and personal objectives are clear, quantifiable, realistic, aligned, and deadlined.',
  },
  {
    term: 'PR',
    fullForm: 'Public Relations',
    category: 'Business, Technology & Finance',
    definition:
      'The strategic communication function focused on building and maintaining a favorable public image and stakeholder relationships.',
  },
  {
    term: 'HR',
    fullForm: 'Human Resources',
    category: 'Business, Technology & Finance',
    definition:
      'The organizational function managing recruitment, training, compensation, performance appraisal, and employee relations.',
  },
  {
    term: 'HRMS',
    fullForm: 'Human Resource Management System',
    category: 'Information Technology',
    definition:
      'Software combining HR processes such as employee records, payroll, attendance, recruitment, and performance tracking.',
  },

  // Additional ICAB Exam Acronyms — Principles of Taxation
  {
    term: 'ITO',
    fullForm: 'Income Tax Ordinance',
    category: 'Principles of Taxation',
    definition:
      'The historic Income Tax Ordinance, 1984 of Bangladesh (replaced by the Income Tax Act, 2023) governing income tax assessment and collection.',
  },
  {
    term: 'DCT',
    fullForm: 'Deputy Commissioner of Taxes',
    category: 'Principles of Taxation',
    definition:
      'The primary assessing officer under Bangladesh tax law empowered to assess returns, issue notices, and determine tax liabilities.',
  },
  {
    term: 'CD',
    fullForm: 'Customs Duty',
    category: 'Principles of Taxation',
    definition:
      'An indirect tax levied on goods imported into or exported from Bangladesh, typically assessed on the assessable customs value.',
  },
  {
    term: 'RD',
    fullForm: 'Regulatory Duty',
    category: 'Principles of Taxation',
    definition:
      'An additional customs levy imposed by the government on selected imports to regulate trade or protect domestic industries.',
  },
  {
    term: 'ATV',
    fullForm: 'Advance Trade VAT',
    category: 'Principles of Taxation',
    definition:
      'A historic advance VAT collected at the import stage on commercial imports in Bangladesh (succeeded by Advance Tax / AT).',
  },
  {
    term: 'HS',
    fullForm: 'Harmonized System Code',
    category: 'Principles of Taxation',
    definition:
      'An internationally standardized numerical classification code used by customs authorities to identify traded goods and apply duty rates.',
  },
  {
    term: 'AOP',
    fullForm: 'Association of Persons',
    category: 'Principles of Taxation',
    definition:
      'A taxable entity status comprising two or more individuals or entities joining together for a common income-earning purpose.',
  },
  {
    term: 'IJCT',
    fullForm: 'Inspecting Joint Commissioner of Taxes',
    category: 'Principles of Taxation',
    definition:
      'A senior tax official in Bangladesh who supervises Deputy Commissioners of Taxes and exercises revision and inspection authority.',
  },

  // Additional ICAB Exam Acronyms — Accounting, Assurance & MI
  {
    term: 'DVS',
    fullForm: 'Document Verification System',
    category: 'Assurance',
    definition:
      'ICAB’s digital verification platform assigning a unique Document Verification Code (DVC) to authenticated audited financial statements.',
  },
  {
    term: 'DVC',
    fullForm: 'Document Verification Code',
    category: 'Assurance',
    definition:
      'A unique verification code generated through ICAB’s Document Verification System (DVS) to authenticate audited financial statements.',
  },
  {
    term: 'OAR',
    fullForm: 'Overhead Absorption Rate',
    category: 'Management Information',
    definition:
      'Budgeted production overheads divided by the budgeted activity level (e.g., labor hours or machine hours) to absorb indirect costs into units.',
  },
  {
    term: 'MUS',
    fullForm: 'Monetary Unit Sampling',
    category: 'Assurance',
    definition:
      'A statistical audit sampling technique where each currency unit has an equal chance of selection, focusing testing on higher-value balances.',
  },
  {
    term: 'COS',
    fullForm: 'Cost of Sales',
    category: 'Accounting',
    definition:
      'Opening inventory plus purchases (and direct production costs) minus closing inventory, representing the direct cost of goods sold.',
  },

  // Additional ICAB Exam Acronyms — Information Technology
  {
    term: 'RAID',
    fullForm: 'Redundant Array of Independent Disks',
    category: 'Information Technology',
    definition:
      'A storage technology combining multiple physical drives into one logical unit to improve redundancy, fault tolerance, or read/write speed.',
  },
  {
    term: 'COBOL',
    fullForm: 'Common Business-Oriented Language',
    category: 'Information Technology',
    definition:
      'A legacy high-level programming language designed for business data processing, still used in many banking and mainframe systems.',
  },
  {
    term: 'EFT',
    fullForm: 'Electronic Funds Transfer',
    category: 'Information Technology',
    definition:
      'Computerized transfer of money directly between bank accounts without paper checks or physical cash.',
  },
  {
    term: 'SEO',
    fullForm: 'Search Engine Optimization',
    category: 'Information Technology',
    definition:
      'Practices that improve a website’s visibility and ranking in organic (unpaid) search engine results.',
  },
  {
    term: 'RFID',
    fullForm: 'Radio-Frequency Identification',
    category: 'Information Technology',
    definition:
      'Wireless technology using electromagnetic tags and readers to automatically track inventory, assets, or shipments without line of sight.',
  },
  {
    term: 'SIS',
    fullForm: 'Strategic Information System',
    category: 'Information Technology',
    definition:
      'An information system that supports or shapes an organization’s long-term competitive strategy and market positioning.',
  },
  {
    term: 'ENIAC',
    fullForm: 'Electronic Numerical Integrator and Computer',
    category: 'Information Technology',
    definition:
      'One of the earliest general-purpose electronic digital computers, completed in the 1940s using vacuum tubes.',
  },
  {
    term: 'UNIVAC',
    fullForm: 'Universal Automatic Computer',
    category: 'Information Technology',
    definition:
      'The first commercially produced electronic computer in the United States, widely noted in early IT history.',
  },
  {
    term: 'PC',
    fullForm: 'Personal Computer',
    category: 'Information Technology',
    definition:
      'A general-purpose microcomputer designed for individual use at work, home, or study.',
  },
];

const glossaryByKey = new Map<string, GlossaryEntry[]>();

for (const entry of RAW_GLOSSARY_ENTRIES) {
  const key = entry.term.toUpperCase();
  const list = glossaryByKey.get(key);
  if (list) {
    list.push(entry);
  } else {
    glossaryByKey.set(key, [entry]);
  }
}

const ALLOWED_TITLE_CASE_ABBREVS = new Set(['Dr', 'Cr']);

function countUppercaseLetters(value: string): number {
  let count = 0;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      count += 1;
    }
  }
  return count;
}

function isSingleWordAcronymEntry(entry: GlossaryEntry): boolean {
  return !/\s/.test(entry.term) && /[A-Z]/.test(entry.term);
}

function matchesAcronymCasing(rawTrimmed: string, entry: GlossaryEntry): boolean {
  if (!isSingleWordAcronymEntry(entry)) {
    return true;
  }
  const upperCount = countUppercaseLetters(rawTrimmed);
  if (upperCount === 0) {
    // Never match all-lowercase common English words (e.g. "smart", "man", "bin", "tin", "ram", "raid", "it", "at")
    return false;
  }
  if (upperCount === 1) {
    // Permit standard accounting abbreviations like "Dr"/"Cr", reject sentence-start Title Case words like "Smart"/"At"/"It"
    return ALLOWED_TITLE_CASE_ABBREVS.has(rawTrimmed);
  }
  return true;
}

function getGlossaryCandidateKeys(rawTrimmed: string): string[] {
  const normalizedApostrophe = rawTrimmed.replace(/\u2019/g, "'");
  const keys: string[] = [];
  const pushKey = (key: string) => {
    if (key && !keys.includes(key)) {
      keys.push(key);
    }
  };

  pushKey(normalizedApostrophe.toUpperCase());

  // Possessive acronyms: ICAB's, BSEC's, ISAs', R&D's, SaaS's
  const possessiveMatch = /^([A-Za-z0-9&/]{2,10})(?:'s|s')$/.exec(
    normalizedApostrophe,
  );
  if (possessiveMatch && countUppercaseLetters(possessiveMatch[1]) >= 2) {
    pushKey(possessiveMatch[1].toUpperCase());
  }

  // Pluralized acronyms with strictly lowercase trailing 's': ISAs, KPIs, AGMs, AOPs, SROs, DVCs
  const pluralMatch = /^([A-Za-z0-9&/]{2,10})s$/.exec(normalizedApostrophe);
  if (pluralMatch && countUppercaseLetters(pluralMatch[1]) >= 2) {
    pushKey(pluralMatch[1].toUpperCase());
  }

  return keys;
}

export function lookupGlossary(term: string, subject?: string): GlossaryEntry | null {
  const trimmed = term.trim();
  if (!trimmed) return null;

  const candidateKeys = getGlossaryCandidateKeys(trimmed);
  let candidates: GlossaryEntry[] | undefined;
  for (const key of candidateKeys) {
    const found = glossaryByKey.get(key);
    if (found && found.length > 0) {
      const casingMatched = found.filter((entry) =>
        matchesAcronymCasing(trimmed, entry),
      );
      if (casingMatched.length > 0) {
        candidates = casingMatched;
        break;
      }
    }
  }

  if (!candidates || candidates.length === 0) {
    return null;
  }

  const subjectLower = subject?.toLowerCase() ?? '';
  const matchesSubject = (entry: GlossaryEntry) =>
    Boolean(subjectLower) &&
    (entry.category.toLowerCase() === subjectLower ||
      subjectLower.includes(entry.category.toLowerCase()) ||
      entry.category.toLowerCase().includes(subjectLower));

  if (subjectLower) {
    const matched = candidates.find(matchesSubject);
    if (matched) return matched;
  }

  const nonStrict = candidates.filter((entry) => !entry.strictCategory);
  return nonStrict[0] ?? null;
}
