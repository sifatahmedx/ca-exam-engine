import 'fake-indexeddb/auto';
import { StrictMode } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { SetupView } from './views/SetupView';
import { stripAnswerSecrets } from './domain/parser';
import { TEST_CA_EXAM } from './test/fixtures';
import {
  ACTIVE_ATTEMPT_EXAM_STORAGE_KEY,
  ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY,
  clearActiveAttempt,
  clearActiveResult,
  loadActiveAttempt,
  saveActiveAttempt,
} from './storage/activeAttempt';
import {
  clearCustomExams,
  listCustomExams,
  saveCustomExam,
} from './storage/customExamsDb';
import { clearHistory, listHistory } from './storage/historyDb';

async function importTestExamViaModal(
  user: ReturnType<typeof userEvent.setup>,
  exam = TEST_CA_EXAM,
  addedBy = 'Sifat Ahmed',
) {
  await user.click(screen.getByRole('button', { name: /Add Exam/i }));
  const addDialog = await screen.findByRole('dialog', { name: /Add Exam/i });
  const uploaderInput = within(addDialog).getByLabelText(/Your Name/i);
  if ((uploaderInput as HTMLInputElement).value !== addedBy) {
    await user.clear(uploaderInput);
    await user.type(uploaderInput, addedBy);
  }
  await user.click(within(addDialog).getByRole('tab', { name: /Paste from Gemini/i }));
  const textarea = within(addDialog).getByLabelText(/Paste Gemini's reply/i);
  fireEvent.change(textarea, {
    target: { value: JSON.stringify(exam) },
  });
  await user.click(within(addDialog).getByRole('button', { name: /^Add Exam$/i }));
  return await screen.findByRole('dialog', { name: /Start Exam/i });
}

async function startModalWithName(
  user: ReturnType<typeof userEvent.setup>,
  startModal: HTMLElement,
  studentName = 'Sifat Ahmed',
) {
  const nameInput = within(startModal).getByLabelText(/Your Name/i);
  if ((nameInput as HTMLInputElement).value !== studentName) {
    await user.clear(nameInput);
    await user.type(nameInput, studentName);
  }
  await user.click(within(startModal).getByRole('button', { name: /Start Exam/i }));
}

describe('CA Exam Engine UI integration', () => {
  beforeEach(async () => {
    vi.useRealTimers();
    window.localStorage.clear();
    clearActiveAttempt();
    clearActiveResult();
    await clearHistory();
    await clearCustomExams();
    window.history.replaceState(null, '', '/');
    window.scrollTo = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders ICAB CA sample papers without pre-exam AI warning badges and filters by CA subject', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.queryByText('Certificate Level Practice')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'CA Exam Engine home' })).toBeInTheDocument();
    expect(screen.getByText('CA Certificate Level · Computer-Based Practice')).toBeInTheDocument();
    expect(screen.queryByText(/Demo Exam/i)).not.toBeInTheDocument();

    const library = screen.getByRole('region', { name: /Exams Library/i });
    expect(
      within(library).getByText(
        'Take a mock exam from the library below, or upload your own exam.',
      ),
    ).toBeInTheDocument();
    expect(within(library).queryByText('Accounting Level 1')).not.toBeInTheDocument();
    expect(within(library).getByText('Assurance Level 1')).toBeInTheDocument();
    expect(
      within(library).getByText('BTF Level 1'),
    ).toBeInTheDocument();
    expect(
      within(library).getByText('Information Technology Introductory Exam'),
    ).toBeInTheDocument();
    expect(
      within(library).getByText('ICAB Certificate Level Business Law Sample Paper'),
    ).toBeInTheDocument();
    expect(
      within(library).getByText('ICAB Certificate Level Management Information Sample Paper'),
    ).toBeInTheDocument();
    expect(
      within(library).getByText('ICAB Certificate Level Principles of Taxation Sample Paper'),
    ).toBeInTheDocument();

    // No pre-exam AI Key badges; marks, duration, and exhibits displayed cleanly
    expect(within(library).queryByText(/Unofficial AI Key/i)).toBeNull();
    expect(within(library).getAllByText(/100 marks/i)).toHaveLength(4);
    expect(within(library).getAllByText(/94 marks/i)).toHaveLength(1);
    expect(within(library).getAllByText(/50 marks/i)).toHaveLength(1);
    expect(within(library).getAllByText(/90 min/i)).toHaveLength(4);
    expect(within(library).getAllByText(/60 min/i)).toHaveLength(2);
    expect(within(library).getByText(/1 Exhibit$/i)).toBeInTheDocument();

    // Footer credits for Siyam Ahmed and Sifat Ahmed
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByText('Skeleton by')).toBeInTheDocument();
    expect(within(footer).getByText(/Mock Test Platform · Not affiliated with ICAB/i)).toBeInTheDocument();
    expect(within(footer).queryByText(/Independent/i)).not.toBeInTheDocument();
    expect(within(footer).getByRole('link', { name: 'Siyam Ahmed' })).toHaveAttribute(
      'href',
      'https://github.com/siyam-eng',
    );
    expect(within(footer).getByRole('link', { name: 'Sifat Ahmed' })).toHaveAttribute(
      'href',
      'https://github.com/sifatahmedx',
    );

    // Filter pills by CA subject (sorted alphabetically after All)
    const filters = screen.getByRole('group', { name: /Filter Exams by Subject/i });
    const pillLabels = within(filters)
      .getAllByRole('button')
      .map((btn) =>
        (btn.textContent ?? '').replace(/\s*\d+\s*$/, '').trim(),
      );
    expect(pillLabels).toEqual([
      'All',
      'Assurance',
      'Business, Technology & Finance',
      'Information Technology',
      'Law',
      'Management Information',
      'Principles of Taxation',
    ]);

    await user.click(within(filters).getByRole('button', { name: /^Assurance/i }));
    expect(within(library).getByText('Assurance Level 1')).toBeInTheDocument();
    expect(
      within(library).queryByText('Information Technology Introductory Exam'),
    ).not.toBeInTheDocument();

    await user.click(
      within(filters).getByRole('button', { name: /^Information Technology/i }),
    );
    expect(
      within(library).getByText('Information Technology Introductory Exam'),
    ).toBeInTheDocument();
    expect(within(library).queryByText('Assurance Level 1')).not.toBeInTheDocument();

    await user.click(within(filters).getByRole('button', { name: /^All/i }));
    expect(within(library).getByText('Assurance Level 1')).toBeInTheDocument();
    expect(
      within(library).getByText('ICAB Certificate Level Principles of Taxation Sample Paper'),
    ).toBeInTheDocument();
  });

  it('lazy-loads a CA sample paper card into Start Exam modal with Total Marks and without pre-exam AI Key notice', async () => {
    const user = userEvent.setup();
    render(<App />);

    const library = screen.getByRole('region', { name: /Exams Library/i });
    await user.click(
      within(library).getByRole('button', { name: /Assurance Level 1/i }),
    );

    const startModal = await screen.findByRole('dialog', { name: /Start Exam/i });
    expect(
      within(startModal).getByText('Assurance Level 1'),
    ).toBeInTheDocument();
    expect(within(startModal).queryByText(/Unofficial AI Key/i)).toBeNull();
    expect(within(startModal).getByText(/Total Marks/i)).toBeInTheDocument();
    expect(within(startModal).getByLabelText(/Duration \(minutes\)/i)).toHaveValue(90);
  });

  it('shows the 25 MCQ main exam note on IT exam cards and Start Exam modal only', async () => {
    const user = userEvent.setup();
    render(<App />);

    const noteText = 'Note: The main exam will be based on 25 MCQ only.';
    const library = screen.getByRole('region', { name: /Exams Library/i });
    const itCard = within(library).getByRole('button', {
      name: /Information Technology Introductory Exam/i,
    });
    const assuranceCard = within(library).getByRole('button', {
      name: /Assurance Level 1/i,
    });

    expect(within(itCard).getByText(noteText)).toBeInTheDocument();
    expect(within(assuranceCard).queryByText(noteText)).not.toBeInTheDocument();

    await user.click(itCard);
    const itModal = await screen.findByRole('dialog', { name: /Start Exam/i });
    expect(within(itModal).getByRole('note')).toHaveTextContent(noteText);
    await user.click(within(itModal).getByRole('button', { name: /^Cancel$/i }));

    await user.click(assuranceCard);
    const assuranceModal = await screen.findByRole('dialog', { name: /Start Exam/i });
    expect(within(assuranceModal).queryByText(noteText)).not.toBeInTheDocument();
  });

  it('imports a Custom Exam via Add Exam modal, persists in IndexedDB across reloads, and supports Delete', async () => {
    const user = userEvent.setup();
    const firstRender = render(<App />);

    const startModal = await importTestExamViaModal(user);
    expect(within(startModal).getByText(TEST_CA_EXAM.examTitle)).toBeInTheDocument();

    await user.click(within(startModal).getByRole('button', { name: /^Cancel$/i }));
    const library = screen.getByRole('region', { name: /Exams Library/i });
    expect(within(library).getByText(TEST_CA_EXAM.examTitle)).toBeInTheDocument();
    expect(within(library).getByText('Added by Sifat Ahmed')).toBeInTheDocument();

    const filters = screen.getByRole('group', { name: /Filter Exams by Subject/i });
    expect(
      within(filters).queryByRole('button', { name: /^Custom/i }),
    ).not.toBeInTheDocument();
    await user.click(within(filters).getByRole('button', { name: /^Accounting/i }));
    expect(within(library).getByText(TEST_CA_EXAM.examTitle)).toBeInTheDocument();
    expect(
      within(library).queryByText('Information Technology Introductory Exam'),
    ).not.toBeInTheDocument();

    // Persisted across reload
    firstRender.unmount();
    render(<App />);
    const reloadedLibrary = screen.getByRole('region', { name: /Exams Library/i });
    await waitFor(() => {
      expect(within(reloadedLibrary).getByText(TEST_CA_EXAM.examTitle)).toBeInTheDocument();
    });

    // Delete via confirmation modal
    await user.click(
      within(reloadedLibrary).getByRole('button', {
        name: `Delete Custom Exam ${TEST_CA_EXAM.examTitle}`,
      }),
    );
    const deleteDialog = screen.getByRole('dialog', { name: /Delete Custom Exam\?/i });
    await user.click(within(deleteDialog).getByRole('button', { name: /Delete Custom Exam/i }));

    await waitFor(async () => {
      expect(within(reloadedLibrary).queryByText(TEST_CA_EXAM.examTitle)).not.toBeInTheDocument();
      const stored = await listCustomExams();
      expect(stored.exams).toHaveLength(0);
    });
  });

  it('runs a complete multi-type CA Attempt with Answer Isolation, Calculator, Partial credit, Scenario review, History, and Retry', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    const startModal = await importTestExamViaModal(user);
    await startModalWithName(user, startModal);

    // STRICT ANSWER ISOLATION during Attempt (DOM + localStorage)
    expect(
      await screen.findByRole('heading', { name: TEST_CA_EXAM.examTitle }),
    ).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('correctIndex');
    expect(container.innerHTML).not.toContain('correctIndices');
    expect(container.innerHTML).not.toContain('correctValue');
    expect(container.innerHTML).not.toContain('Add back non-cash depreciation.');
    expect(container.innerHTML).not.toContain('Operating cash flow extract per IAS 7.');
    expect(container.innerHTML).not.toContain('IAS 7 covers Statements of Cash Flows.');
    const persistedExamRaw =
      window.localStorage.getItem(ACTIVE_ATTEMPT_EXAM_STORAGE_KEY) ?? '';
    const persistedProgressRaw =
      window.localStorage.getItem(ACTIVE_ATTEMPT_PROGRESS_STORAGE_KEY) ?? '';
    expect(persistedExamRaw).not.toContain('correctIndex');
    expect(persistedExamRaw).not.toContain('correctIndices');
    expect(persistedExamRaw).not.toContain('correctValue');
    expect(persistedExamRaw).not.toContain('explanation');
    expect(persistedProgressRaw).not.toContain(TEST_CA_EXAM.examTitle);
    expect(screen.queryByText(/Negative Mark/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /Option label style/i })).not.toBeInTheDocument();

    // Sticky header pins the single Moodle Time left timer + One by one / All toggle
    const topBar = screen.getByRole('banner');
    expect(within(topBar).getByRole('timer', { name: /Time remaining/i })).toHaveTextContent(
      /Time left/i,
    );
    const displayModeGroup = within(topBar).getByRole('group', {
      name: /Question display mode/i,
    });
    expect(within(displayModeGroup).getByRole('button', { name: 'One by one' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(displayModeGroup).getByRole('button', { name: 'All' }));
    expect(screen.getByRole('article', { name: 'Question 1' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Question 2' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Question 6' })).toBeInTheDocument();
    await user.click(within(displayModeGroup).getByRole('button', { name: 'One by one' }));

    // Moodle Quiz navigation sidebar shows section headings
    const navSidebar = screen.getByRole('complementary', {
      name: /Quiz navigation/i,
    });
    expect(within(navSidebar).getByText('Section A: Scenario')).toBeInTheDocument();
    expect(within(navSidebar).getByText('Section B: Short Questions')).toBeInTheDocument();

    // Toggle Calculator during Attempt & evaluate 100 + 25 = 125
    const calcBtn = screen.getByRole('button', { name: /Calculator/i });
    expect(calcBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(calcBtn);
    expect(calcBtn).toHaveAttribute('aria-expanded', 'true');
    const calcDialog = screen.getByRole('dialog', { name: /Calculator/i });
    await user.click(within(calcDialog).getByRole('button', { name: '1' }));
    await user.click(within(calcDialog).getByRole('button', { name: '0' }));
    await user.click(within(calcDialog).getByRole('button', { name: '0' }));
    await user.click(within(calcDialog).getByRole('button', { name: 'Add' }));
    await user.click(within(calcDialog).getByRole('button', { name: '2' }));
    await user.click(within(calcDialog).getByRole('button', { name: '5' }));
    await user.click(within(calcDialog).getByRole('button', { name: 'Equals' }));
    expect(within(calcDialog).getByLabelText(/Calculator display/i)).toHaveTextContent('125');
    await user.click(within(calcDialog).getByRole('button', { name: /Close calculator/i }));
    expect(calcBtn).toHaveAttribute('aria-expanded', 'false');

    // Q1 (Page 1 of 6): Single-question pagination — Q2 is not rendered simultaneously
    expect(screen.queryByRole('article', { name: 'Question 2' })).not.toBeInTheDocument();
    const q1 = screen.getByRole('article', { name: 'Question 1' });
    expect(within(q1).getByText('Marked out of 10.00')).toBeInTheDocument();
    expect(within(q1).getByText('Not yet answered')).toBeInTheDocument();
    expect(
      within(q1).getByText('ABC Ltd — Statement of Financial Position'),
    ).toBeInTheDocument();
    expect(
      within(q1).getByText('Statement of Cash Flows (Extract)'),
    ).toBeInTheDocument();
    await user.type(within(q1).getByLabelText('Depreciation adjustment'), '100000');
    expect(within(q1).getByText('Incomplete answer')).toBeInTheDocument();
    await user.selectOptions(within(q1).getByLabelText('Cash flow direction'), '0');
    await user.type(within(q1).getByLabelText('Cash at end of year'), '200000');
    expect(within(q1).getByText('Answer saved')).toBeInTheDocument();
    expect(within(q1).getByText(/All statement lines filled/i)).toBeInTheDocument();

    // Advance to Q2 using Next page, then test Previous page + Quiz navigation jump
    await user.click(screen.getByRole('button', { name: /Next page/i }));
    expect(screen.queryByRole('article', { name: 'Question 1' })).not.toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Question 2' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Previous page/i }));
    expect(screen.getByRole('article', { name: 'Question 1' })).toBeInTheDocument();

    const currentNavBar = screen.getByRole('complementary', {
      name: /Quiz navigation/i,
    });
    await user.click(
      within(currentNavBar).getByRole('button', { name: /Question 2 \(Accounting\)/i }),
    );

    // Q2: Single-choice (correct -> 2 / 2) + Flag
    const q2 = screen.getByRole('article', { name: 'Question 2' });
    expect(within(q2).getByText('Marked out of 2.00')).toBeInTheDocument();
    await user.click(within(q2).getByRole('radio', { name: /IAS 7/i }));
    expect(within(q2).getByText('Answer saved')).toBeInTheDocument();
    await user.click(within(q2).getByRole('button', { name: /Flag question/i }));
    expect(within(q2).getByRole('button', { name: /Remove flag/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Flagged question chip appears in navigation & mobile/iPad bar, and Jump to... labels it as Flagged
    expect(
      screen.getAllByRole('button', { name: /Jump to flagged Question 2/i }).length,
    ).toBeGreaterThanOrEqual(1);
    const jumpSelect = screen.getByLabelText(/Jump to question/i);
    expect(
      within(jumpSelect).getByRole('option', { name: /Question 2.*Flagged/i }),
    ).toBeInTheDocument();

    // Q3: Multiple-response with selection cap (select 1 right + 1 wrong -> 1 / 2 Partial)
    await user.click(screen.getByRole('button', { name: /Next page/i }));
    const q3 = screen.getByRole('article', { name: 'Question 3' });
    const sofpCheckbox = within(q3).getByRole('checkbox', {
      name: /Statement of Financial Position/i,
    });
    const tbCheckbox = within(q3).getByRole('checkbox', { name: /Trial Balance/i });
    const scfCheckbox = within(q3).getByRole('checkbox', {
      name: /Statement of Cash Flows/i,
    });
    await user.click(sofpCheckbox);
    await user.click(tbCheckbox);
    expect(within(q3).getByText('2 of 2 selected')).toBeInTheDocument();
    expect(scfCheckbox).toBeDisabled();

    // Q4: Multi-part (part a correct -> 1 / 1, part b left empty -> 1 / 3 Partial)
    await user.click(screen.getByRole('button', { name: /Next page/i }));
    const q4 = screen.getByRole('article', { name: 'Question 4' });
    await user.click(within(q4).getByRole('radio', { name: /True/i }));
    expect(within(q4).getByText('Incomplete answer')).toBeInTheDocument();

    // Q5: Select-blank (b1 correct, b2 wrong -> 1 / 2 Partial)
    await user.click(screen.getByRole('button', { name: /Next page/i }));
    const q5 = screen.getByRole('article', { name: 'Question 5' });
    await user.selectOptions(within(q5).getByLabelText(/Question 5 blank 1/i), '0');
    await user.selectOptions(within(q5).getByLabelText(/Question 5 blank 2/i), '0');

    // Q6 (Final page): Numeric with live strict-numeric warning on commas, then valid input (2 / 2 Correct)
    await user.click(screen.getByRole('button', { name: /Next page/i }));
    const q6 = screen.getByRole('article', { name: 'Question 6' });
    const q6Input = within(q6).getByLabelText(/Numeric answer for Question 6/i);
    await user.type(q6Input, '330,000');
    expect(within(q6).getByRole('alert')).toHaveTextContent(/Remove commas/i);
    expect(q6Input).toHaveAttribute('aria-invalid', 'true');
    await user.clear(q6Input);
    await user.type(q6Input, '330000');
    expect(within(q6).queryByRole('alert')).not.toBeInTheDocument();
    expect(q6Input).toHaveAttribute('aria-invalid', 'false');

    // On final question, "Next page" becomes "Finish attempt ..." -> opens Summary of attempt
    await user.click(
      within(screen.getByRole('main')).getByRole('button', {
        name: /Finish attempt \.\.\./i,
      }),
    );
    const summaryAttempt = screen.getByRole('region', { name: /Summary of attempt/i });
    expect(within(summaryAttempt).getByText('Summary of attempt')).toBeInTheDocument();
    expect(within(summaryAttempt).getAllByText('Answer saved')).toHaveLength(5);
    expect(within(summaryAttempt).getByText('Incomplete answer')).toBeInTheDocument();

    // Submit all and finish -> Moodle Confirmation modal -> Submit all and finish
    await user.click(
      within(summaryAttempt).getByRole('button', { name: /Submit all and finish/i }),
    );
    const confirmDialog = screen.getByRole('dialog', { name: /Confirmation/i });
    expect(within(confirmDialog).getByText(/1 Incomplete Question/i)).toBeInTheDocument();
    expect(within(confirmDialog).getByText(/1 Flagged Question/i)).toBeInTheDocument();
    await user.click(
      within(confirmDialog).getByRole('button', { name: /Submit all and finish/i }),
    );

    // Post-submission AI-generated answer warning banner on Result & Solution page
    const aiWarning = await screen.findByRole('note', {
      name: /AI-generated answer key warning/i,
    });
    expect(
      within(aiWarning).getByText(/AI-Generated Results & Solutions/i),
    ).toBeInTheDocument();
    expect(within(aiWarning).getByText(/official ICAB answer sheet/i)).toBeInTheDocument();

    // ResultView Summary: 6 + 2 + 1 + 1 + 1 + 2 = 13 / 21 (61.9%), Passed >= 50%
    const summary = screen.getByRole('region', { name: /Score Summary/i });
    expect(within(summary).getByText('13')).toBeInTheDocument();
    expect(within(summary).getByText('/ 21')).toBeInTheDocument();
    expect(within(summary).getByText('(61.9%)')).toBeInTheDocument();
    expect(within(summary).getByText(/Passed >= 50%/i)).toBeInTheDocument();

    // Section Breakdown & Subject Breakdown tables
    expect(
      screen.getByRole('region', { name: /Section Breakdown/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: /Subject Breakdown/i }),
    ).toBeInTheDocument();

    // Row-by-row Scenario Review + Collapsible Exhibits in Q1
    const reviewQ1 = screen.getByRole('article', { name: 'Review Question 1' });
    expect(within(reviewQ1).getByText('6 / 10 marks')).toBeInTheDocument();
    expect(within(reviewQ1).getByText('Depreciation adjustment')).toBeInTheDocument();
    expect(
      within(reviewQ1).getByText('Add back non-cash depreciation.'),
    ).toBeInTheDocument();
    expect(
      within(reviewQ1).queryByText('ABC Ltd — Statement of Financial Position'),
    ).not.toBeInTheDocument();
    await user.click(within(reviewQ1).getByRole('button', { name: /Show Exhibits \(1\)/i }));
    expect(
      within(reviewQ1).getByText('ABC Ltd — Statement of Financial Position'),
    ).toBeInTheDocument();

    // Filter tabs: Partial (4) & Correct (2)
    const filterGroup = screen.getByRole('group', { name: /Filter reviewed Questions/i });
    await user.click(within(filterGroup).getByRole('button', { name: /^Partial/i }));
    expect(screen.getAllByRole('article')).toHaveLength(4);

    await user.click(within(filterGroup).getByRole('button', { name: /^Correct/i }));
    expect(screen.getAllByRole('article')).toHaveLength(2);

    // History persisted in IndexedDB
    await waitFor(async () => {
      const history = await listHistory();
      expect(history.entries).toHaveLength(1);
      expect(history.entries[0].result.earnedMarks).toBe(13);
      expect(history.entries[0].result.passed).toBe(true);
    });

    // Retry button includes Partial + Wrong + Unanswered (4)
    await user.click(
      screen.getByRole('button', {
        name: /Practice Wrong, Partial & Unanswered \(4\)/i,
      }),
    );
    const retryDialog = await screen.findByRole('dialog', { name: /Start Retry Attempt/i });
    expect(within(retryDialog).getByText(`${TEST_CA_EXAM.examTitle} (Retry)`)).toBeInTheDocument();
    await user.click(within(retryDialog).getByRole('button', { name: /^Cancel$/i }));

    // Verify History tab entry display
    const navTabs = screen.getByRole('tablist', { name: /Workspace sections/i });
    await user.click(within(navTabs).getByRole('tab', { name: /History/i }));
    const historySection = screen.getByRole('region', { name: /Recent History/i });
    expect(within(historySection).getByText(/Score: 13 \/ 21 \(61.9%\)/i)).toBeInTheDocument();
    expect(within(historySection).getByText(/Passed \(≥50%\)/i)).toBeInTheDocument();
  });

  it('auto-resumes mid-Attempt on reload preserving active Question index, multi-type Answers, and Flags', async () => {
    const user = userEvent.setup();
    const firstRender = render(<App />);

    const startModal = await importTestExamViaModal(user);
    await startModalWithName(user, startModal);

    await user.click(await screen.findByRole('button', { name: /Next page/i }));
    const q2 = screen.getByRole('article', { name: 'Question 2' });
    await user.click(within(q2).getByRole('radio', { name: /IAS 7/i }));
    await user.click(within(q2).getByRole('button', { name: /Flag question/i }));

    const saved = loadActiveAttempt();
    expect(saved?.currentQuestionIndex).toBe(1);
    expect(saved?.answers[2]).toEqual({ kind: 'single-choice', selectedIndex: 1 });
    expect(saved?.flaggedIds).toEqual([2]);

    firstRender.unmount();
    render(<App />);

    const resumedQ2 = await screen.findByRole('article', { name: 'Question 2' });
    expect(within(resumedQ2).getByRole('radio', { name: /IAS 7/i })).toBeChecked();
    expect(within(resumedQ2).getByRole('button', { name: /Remove flag/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('auto-submits immediately on reload under StrictMode when wall-clock Deadline expired while away', async () => {
    const now = Date.now();
    await saveCustomExam({
      id: 'local-expired-fixture',
      exam: TEST_CA_EXAM,
      addedAt: now - 20 * 60_000,
      source: 'local',
    });
    saveActiveAttempt({
      attemptId: 'expired-ca-attempt-1',
      exam: stripAnswerSecrets(TEST_CA_EXAM),
      examId: 'local-expired-fixture',
      examKind: 'custom',
      examSource: 'local',
      overrides: { durationMinutes: 10, passPercentage: 50 },
      startedAt: now - 15 * 60_000,
      endsAt: now - 5 * 60_000,
      answers: {
        2: { kind: 'single-choice', selectedIndex: 1 },
        6: { kind: 'numeric', raw: '330000' },
      },
      flaggedIds: [2],
    });

    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );

    expect(
      await screen.findByText(/The wall-clock Deadline passed while you were away/i),
    ).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: /Score Summary/i });
    expect(within(summary).getAllByText('4')).toHaveLength(2);
    expect(within(summary).getByText('/ 21')).toBeInTheDocument();
    expect(within(summary).getByText('(19.05%)')).toBeInTheDocument();
    expect(within(summary).getByText(/Below 50%/i)).toBeInTheDocument();

    await waitFor(async () => {
      expect(loadActiveAttempt()).toBeNull();
      const history = await listHistory();
      expect(history.entries).toHaveLength(1);
      expect(history.entries[0].autoSubmittedReason).toBe('expired-on-reload');
      expect(history.entries[0].timeTakenSeconds).toBe(600);
    });
  });

  it('discards an active Attempt without saving History and validates Add Exam JSON errors', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Standalone Get Gemini Prompt header button should be removed
    expect(screen.queryByRole('button', { name: /Get Gemini Prompt/i })).not.toBeInTheDocument();

    // Invalid JSON in Add Exam modal (verifies Gemini prompt picker collapsed by default + reveal dropdown)
    await user.click(screen.getByRole('button', { name: /Add Exam/i }));
    const addDialog = await screen.findByRole('dialog', { name: /Add Exam/i });
    expect(
      within(addDialog).getByText(/First have Google Gemini prepare your exam/i),
    ).toBeInTheDocument();
    expect(
      within(addDialog).getByRole('button', { name: /Without Answers/i }),
    ).toBeInTheDocument();
    expect(
      within(addDialog).getByRole('button', { name: /With Answers/i }),
    ).toBeInTheDocument();
    expect(within(addDialog).getByRole('button', { name: /Copy Prompt/i })).toBeInTheDocument();
    expect(within(addDialog).queryByText(/OUTPUT FORMAT/i)).not.toBeInTheDocument();

    // Frosted-glass "How it works" instruction toggle starts collapsed and expands/collapses cleanly
    const howItWorksBtn = within(addDialog).getByRole('button', { name: /How it works/i });
    expect(howItWorksBtn).toHaveClass('icab-glass-info');
    expect(howItWorksBtn).toHaveAttribute('aria-expanded', 'false');
    expect(within(addDialog).queryByText(/Quick guide: Making to uploading JSON/i)).not.toBeInTheDocument();

    await user.click(howItWorksBtn);
    expect(howItWorksBtn).toHaveAttribute('aria-expanded', 'true');
    expect(within(addDialog).getByText(/Quick guide: Making to uploading JSON/i)).toBeInTheDocument();
    expect(within(addDialog).getByText(/ICAEW \/ Kaplan \/ BPP question bank/i)).toBeInTheDocument();
    await user.click(howItWorksBtn);
    expect(howItWorksBtn).toHaveAttribute('aria-expanded', 'false');
    expect(within(addDialog).queryByText(/Quick guide: Making to uploading JSON/i)).not.toBeInTheDocument();

    // Dropdown reveals and hides the prompt text on click
    await user.click(within(addDialog).getByRole('button', { name: /Show prompt/i }));
    expect(within(addDialog).getByText(/OUTPUT FORMAT/i)).toBeInTheDocument();
    await user.click(within(addDialog).getByRole('button', { name: /Hide prompt/i }));
    expect(within(addDialog).queryByText(/OUTPUT FORMAT/i)).not.toBeInTheDocument();

    await user.click(within(addDialog).getByRole('tab', { name: /Paste from Gemini/i }));
    fireEvent.change(within(addDialog).getByLabelText(/Paste Gemini's reply/i), {
      target: { value: '{"examTitle": "", "durationMinutes": 0}' },
    });
    // Requires Your Name before importing
    await user.click(within(addDialog).getByRole('button', { name: /^Add Exam$/i }));
    expect(
      within(addDialog).getByText(/Please enter your name/i),
    ).toBeInTheDocument();

    await user.type(within(addDialog).getByLabelText(/Your Name/i), 'Sifat Ahmed');
    await user.click(within(addDialog).getByRole('button', { name: /^Add Exam$/i }));
    const alert = within(addDialog).getByRole('alert', { name: /Exam validation errors/i });
    expect(within(alert).getByText(/examTitle must be a non-empty string\./i)).toBeInTheDocument();
    await user.click(within(addDialog).getByRole('button', { name: /^Cancel$/i }));

    // Start valid exam then discard
    const startModal = await importTestExamViaModal(user);
    await startModalWithName(user, startModal);
    await user.click(await screen.findByRole('button', { name: /^Discard$/i }));
    await user.click(screen.getByRole('button', { name: /Discard Attempt/i }));

    expect(screen.getByRole('heading', { name: /Exam Engine/i })).toBeInTheDocument();
    expect(loadActiveAttempt()).toBeNull();
    const history = await listHistory();
    expect(history.entries).toHaveLength(0);
  });

  it('shows 7 separate course leaderboards beside Add Exam and auto-updates only at 33%+', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Open Leaderboard via glassy baby-pink button beside Add Exam
    const leaderboardBtn = screen.getByRole('button', { name: /^Leaderboard$/i });
    await user.click(leaderboardBtn);
    expect(leaderboardBtn).toHaveClass('icab-glass-baby-pink');
    const boardsRegion = await screen.findByRole('region', { name: /Course Leaderboards/i });
    expect(
      within(boardsRegion).getByText(
        /Best qualifying scores \(33%\+\) summed per course/i,
      ),
    ).toBeInTheDocument();
    expect(
      within(boardsRegion).getByRole('article', { name: 'Accounting Leaderboard' }),
    ).toBeInTheDocument();
    expect(
      within(boardsRegion).getByRole('article', { name: 'Assurance Leaderboard' }),
    ).toBeInTheDocument();
    expect(
      within(boardsRegion).getByRole('article', {
        name: 'Business, Technology & Finance Leaderboard',
      }),
    ).toBeInTheDocument();
    expect(
      within(boardsRegion).getByRole('article', { name: 'Business Law Leaderboard' }),
    ).toBeInTheDocument();
    expect(
      within(boardsRegion).getByRole('article', {
        name: 'Information Technology Leaderboard',
      }),
    ).toBeInTheDocument();
    expect(
      within(boardsRegion).getByRole('article', {
        name: 'Management Information Leaderboard',
      }),
    ).toBeInTheDocument();
    expect(
      within(boardsRegion).getByRole('article', {
        name: 'Principles of Taxation Leaderboard',
      }),
    ).toBeInTheDocument();

    // Back to Exams -> take Business Law paper, score 0% (< 33%) -> must NOT rank
    await user.click(within(boardsRegion).getByRole('button', { name: /Back to Exams/i }));
    const library = screen.getByRole('region', { name: /Exams Library/i });
    await user.click(
      within(library).getByRole('button', {
        name: /ICAB Certificate Level Business Law Sample Paper/i,
      }),
    );
    const startModalLow = await screen.findByRole('dialog', { name: /Start Exam/i });
    await startModalWithName(user, startModalLow, 'Nadia Islam');

    await user.click(await screen.findByRole('button', { name: /^Finish attempt$/i }));
    await user.click(await screen.findByRole('button', { name: /Submit all and finish/i }));
    const submitDialogLow = await screen.findByRole('dialog', { name: /Confirmation/i });
    await user.click(
      within(submitDialogLow).getByRole('button', { name: /Submit all and finish/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('status', { name: /Course Leaderboard status/i }),
      ).toHaveTextContent(/at least 33%/i);
    });

    await user.click(screen.getByRole('button', { name: /View Leaderboard/i }));
    const lawBoardAfterLow = await screen.findByRole('article', {
      name: 'Business Law Leaderboard',
    });
    expect(within(lawBoardAfterLow).getByText(/No qualifying attempts yet/i)).toBeInTheDocument();

    // Official Accounting attempt scoring 47.62% (>= 33%) via manual submit updates leaderboard
    await user.click(screen.getByRole('button', { name: /Back to Exams/i }));
    const now = Date.now();
    await saveCustomExam({
      id: 'icab-accounting-sample',
      exam: TEST_CA_EXAM,
      addedAt: now - 400_000,
      source: 'local',
      courseSlug: 'icab-accounting-sample',
      isOfficial: true,
    });
    saveActiveAttempt({
      attemptId: 'official-accounting-qualify',
      exam: stripAnswerSecrets(TEST_CA_EXAM),
      examSlug: 'icab-accounting-sample',
      examId: 'icab-accounting-sample',
      examSource: 'local',
      studentName: 'Nadia Islam',
      overrides: { durationMinutes: 10, passPercentage: 50 },
      startedAt: now - 300_000,
      endsAt: now + 300_000,
      answers: {
        1: {
          kind: 'scenario',
          rows: {
            'r-dep': { kind: 'numeric', raw: '100000' },
            'r-dir': { kind: 'dropdown', selectedIndex: 0 },
            'r-end': { kind: 'numeric', raw: '200000' },
          },
        },
        2: { kind: 'single-choice', selectedIndex: 1 },
        6: { kind: 'numeric', raw: '330000' },
      },
      flaggedIds: [],
    });

    cleanup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: /^Finish attempt$/i }));
    await user.click(await screen.findByRole('button', { name: /Submit all and finish/i }));
    const submitDialogHigh = await screen.findByRole('dialog', { name: /Confirmation/i });
    await user.click(
      within(submitDialogHigh).getByRole('button', { name: /Submit all and finish/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('status', { name: /Course Leaderboard status/i }),
      ).toHaveTextContent(/Accounting Leaderboard updated/i);
    });

    await user.click(screen.getByRole('button', { name: /View Leaderboard/i }));
    const accBoard = await screen.findByRole('article', {
      name: 'Accounting Leaderboard',
    });
    expect(within(accBoard).getByText('Nadia Islam')).toBeInTheDocument();
    expect(within(accBoard).getByText('47.62%')).toBeInTheDocument();
  });

  it('shows inline exam selector and quick Ranks shortcut for Custom Exams under a course', async () => {
    const user = userEvent.setup();
    render(<App />);

    const startModal = await importTestExamViaModal(user);
    await user.click(within(startModal).getByRole('button', { name: /^Cancel$/i }));

    const library = screen.getByRole('region', { name: /Exams Library/i });
    const ranksBtn = within(library).getByRole('button', {
      name: `View Leaderboard for ${TEST_CA_EXAM.examTitle}`,
    });
    await user.click(ranksBtn);

    const accBoard = await screen.findByRole('article', {
      name: 'Accounting Leaderboard',
    });
    expect(
      within(accBoard).getByRole('button', { name: 'Course Overall' }),
    ).toBeInTheDocument();
    expect(
      within(accBoard).getByText(/Custom · Not in Course Overall/i),
    ).toBeInTheDocument();
  });

  it('auto-submits when live timer reaches 00:00', async () => {
    const baseTime = new Date('2026-12-15T12:00:00Z').getTime();
    await saveCustomExam({
      id: 'live-timer-fixture',
      exam: TEST_CA_EXAM,
      addedAt: baseTime - 60_000,
      source: 'local',
    });

    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(baseTime);

    saveActiveAttempt({
      attemptId: 'live-timer-ca-attempt',
      exam: stripAnswerSecrets(TEST_CA_EXAM),
      examId: 'live-timer-fixture',
      examKind: 'custom',
      examSource: 'local',
      overrides: { durationMinutes: 1, passPercentage: 50 },
      startedAt: baseTime,
      endsAt: baseTime + 2_000,
      answers: { 2: { kind: 'single-choice', selectedIndex: 1 } },
      flaggedIds: [],
    });

    render(<App />);
    expect(
      await screen.findByRole('timer', { name: /Time remaining/i }),
    ).toHaveTextContent('Time left 0:00:02');

    await act(async () => {
      vi.advanceTimersByTime(2_500);
    });

    vi.useRealTimers();

    expect(
      await screen.findByText(/submitted automatically when the timer reached 00:00/i),
    ).toBeInTheDocument();
    expect(loadActiveAttempt()).toBeNull();
  });

  it('applies live officialExamOverrides to bundled CA cards in SetupView', () => {
    render(
      <SetupView
        stagedExam={null}
        onStageExam={vi.fn()}
        onStartExam={vi.fn()}
        customExams={[]}
        officialExamOverrides={{
          'icab-assurance-sample': {
            slug: 'icab-assurance-sample',
            courseSlug: 'icab-assurance-sample',
            title: 'Assurance Level 1 (Live D1)',
            totalMarks: 80,
            durationMinutes: 75,
          },
        }}
        customExamsLoading={false}
        onImportCustomExam={vi.fn(async () => undefined)}
        onDeleteCustomExam={vi.fn()}
        onSelectCAExam={vi.fn(async () => [])}
        historyEntries={[]}
        historyAvailable={true}
        historyLoading={false}
        onReviewHistory={vi.fn()}
        onDeleteHistory={vi.fn()}
        onClearHistory={vi.fn()}
      />,
    );

    const library = screen.getByRole('region', { name: /Exams Library/i });
    const cardBtn = within(library).getByRole('button', {
      name: /Assurance Level 1 \(Live D1\)/i,
    });
    expect(cardBtn).toBeInTheDocument();
    expect(within(cardBtn).getByText(/80 marks/i)).toBeInTheDocument();
    expect(within(cardBtn).getByText(/75 min/i)).toBeInTheDocument();
  });

  it('sequences shuffled exams by level and progression indicators without hardcoding', async () => {
    const user = userEvent.setup();
    const makeCustom = (
      id: string,
      examTitle: string,
      subject: string,
      addedAt: number,
    ) => ({
      id,
      addedAt,
      addedBy: 'Sifat Ahmed',
      source: 'cloud' as const,
      isOfficial: true,
      exam: {
        examTitle,
        subject,
        durationMinutes: 90,
        passPercentage: 50,
        questions: [
          {
            id: 1,
            subject,
            marks: 2,
            kind: 'single-choice' as const,
            question: `Sample question for ${examTitle}`,
            options: ['A', 'B', 'C', 'D'],
            correctIndex: 0,
            explanation: 'Explanation',
          },
        ],
      },
    });

    render(
      <SetupView
        stagedExam={null}
        onStageExam={vi.fn()}
        onStartExam={vi.fn()}
        customExams={[
          makeCustom('btf-3', 'BTF Level 3', 'Business, Technology & Finance', 500),
          makeCustom('it-final', 'Information Technology Final Exam', 'Information Technology', 400),
          makeCustom('btf-final', 'BTF Final Exam', 'Business, Technology & Finance', 300),
          makeCustom('it-mid', 'Information Technology Intermediate Exam', 'Information Technology', 200),
          makeCustom('btf-2', 'BTF Level 2', 'Business, Technology & Finance', 100),
        ]}
        customExamsLoading={false}
        onImportCustomExam={vi.fn(async () => undefined)}
        onDeleteCustomExam={vi.fn()}
        onSelectCAExam={vi.fn(async () => [])}
        historyEntries={[]}
        historyAvailable={true}
        historyLoading={false}
        onReviewHistory={vi.fn()}
        onDeleteHistory={vi.fn()}
        onClearHistory={vi.fn()}
      />,
    );

    const filters = screen.getByRole('group', { name: /Filter Exams by Subject/i });
    const library = screen.getByRole('region', { name: /Exams Library/i });
    const getCardTitles = () =>
      within(library)
        .getAllByRole('heading', { level: 3 })
        .map((el) => el.textContent?.trim());

    await user.click(
      within(filters).getByRole('button', { name: /^Business, Technology & Finance/i }),
    );
    expect(getCardTitles()).toEqual([
      'BTF Final Exam',
      'BTF Level 3',
      'BTF Level 2',
      'BTF Level 1',
    ]);

    await user.click(
      within(filters).getByRole('button', { name: /^Information Technology/i }),
    );
    expect(getCardTitles()).toEqual([
      'Information Technology Final Exam',
      'Information Technology Intermediate Exam',
      'Information Technology Introductory Exam',
    ]);
  });

  it('navigates Guide overview, subject detail, and reverse-step history without reloading', async () => {
    const user = userEvent.setup();
    const goSpy = vi.spyOn(window.history, 'go').mockImplementation(() => undefined);
    const assignSpy = vi.fn();
    const originalLocation = window.location;
    // Only check assign if writable; jsdom Location is often non-configurable
    const assignDescriptor = Object.getOwnPropertyDescriptor(originalLocation, 'assign');
    if (assignDescriptor?.writable || assignDescriptor?.configurable) {
      vi.spyOn(window.location, 'assign').mockImplementation(assignSpy);
    }

    render(<App />);

    // Import an Accounting custom exam so the Accounting filter pill is available when launching from Guide
    const importedModal = await importTestExamViaModal(user);
    await user.click(within(importedModal).getByRole('button', { name: /^Cancel$/i }));

    // Start at Exams base entry
    expect(window.location.search).toBe('');

    // Open Guide in-app (zero page reload)
    const navTabs = screen.getByRole('tablist', { name: /Workspace sections/i });
    await user.click(within(navTabs).getByRole('tab', { name: /^Guide$/i }));

    expect(assignSpy).not.toHaveBeenCalled();
    expect(window.location.search).toBe('?tab=guide');
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /CA Online Exam Bangladesh Guide & FAQ/i,
      }),
    ).toBeInTheDocument();

    // All 7 subjects are listed
    expect(screen.getAllByRole('button', { name: /Accounting/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /Assurance/i }).length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', { name: /Business, Technology & Finance/i }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', { name: /Business Law/i }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', { name: /Information Technology/i }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', { name: /Management Information/i }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', { name: /Principles of Taxation/i }).length,
    ).toBeGreaterThan(0);

    // Clicking Guide -> Exams pops back 1 step
    await user.click(within(navTabs).getByRole('tab', { name: /^Exams$/i }));
    expect(goSpy).toHaveBeenCalledWith(-1);
    expect(screen.getByRole('region', { name: /Exams Library/i })).toBeInTheDocument();

    // Re-enter Guide -> Accounting subject detail
    goSpy.mockClear();
    await user.click(within(navTabs).getByRole('tab', { name: /^Guide$/i }));
    const accountingButtons = screen.getAllByRole('button', { name: /^Accounting/i });
    await user.click(accountingButtons[0]);

    expect(window.location.search).toBe('?tab=guide&subject=accounting');
    expect(
      screen.getByText(/ICAB Syllabus 2025 Weighting & Syllabus Breakdown/i),
    ).toBeInTheDocument();

    // Back to Guide overview calls history.go(-1)
    await user.click(screen.getByRole('button', { name: /All Guides & FAQ/i }));
    expect(goSpy).toHaveBeenCalledWith(-1);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /CA Online Exam Bangladesh Guide & FAQ/i,
      }),
    ).toBeInTheDocument();

    // Re-enter Accounting -> Start Accounting Mock Exam calls history.go(-2) and filters Exams to Accounting
    goSpy.mockClear();
    await user.click(screen.getAllByRole('button', { name: /^Accounting/i })[0]);
    expect(window.location.search).toBe('?tab=guide&subject=accounting');

    await user.click(
      screen.getByRole('button', { name: /Start Accounting Mock Exam/i }),
    );
    expect(goSpy).toHaveBeenCalledWith(-2);
    const library = screen.getByRole('region', { name: /Exams Library/i });
    expect(library).toBeInTheDocument();
    const filters = screen.getByRole('group', { name: /Filter Exams by Subject/i });
    expect(
      within(filters).getByRole('button', { name: /^Accounting/i }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('pre-filters Exams Library on boot when landing on /?subject=<Subject> from static SEO pages', () => {
    window.history.replaceState(null, '', '/?subject=Law');
    render(<App />);

    const filters = screen.getByRole('group', { name: /Filter Exams by Subject/i });
    expect(within(filters).getByRole('button', { name: /^Law/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const library = screen.getByRole('region', { name: /Exams Library/i });
    expect(
      within(library).getByText('ICAB Certificate Level Business Law Sample Paper'),
    ).toBeInTheDocument();
    expect(within(library).queryByText('Assurance Level 1')).not.toBeInTheDocument();
  });

  it('opens StartExamModal when clicking Retake Exam from ResultView and supports navigating from ResultView to Guide', async () => {
    const user = userEvent.setup();
    render(<App />);

    const startModal = await importTestExamViaModal(user);
    await startModalWithName(user, startModal, 'Sifat Ahmed');

    await user.click(await screen.findByRole('button', { name: /^Finish attempt$/i }));
    await user.click(await screen.findByRole('button', { name: /Submit all and finish/i }));
    const confirmDialog = await screen.findByRole('dialog', { name: /Confirmation/i });
    await user.click(
      within(confirmDialog).getByRole('button', { name: /Submit all and finish/i }),
    );

    await screen.findByRole('region', { name: /Score Summary/i });

    // Retake Exam opens StartExamModal (allowing student to edit name/duration)
    await user.click(screen.getByRole('button', { name: /Retake Exam/i }));
    const retakeModal = await screen.findByRole('dialog', { name: /Start Exam/i });
    expect(within(retakeModal).getByText(TEST_CA_EXAM.examTitle)).toBeInTheDocument();
    expect(within(retakeModal).getByLabelText(/Your Name/i)).toHaveValue('Sifat Ahmed');
    await user.click(within(retakeModal).getByRole('button', { name: /^Cancel$/i }));

    // Review from History -> navigate via footer Guide link without getting trapped in ResultView
    const navTabs = screen.getByRole('tablist', { name: /Workspace sections/i });
    await user.click(within(navTabs).getByRole('tab', { name: /^History/i }));
    const historySection = screen.getByRole('region', { name: /Recent History/i });
    await user.click(within(historySection).getByRole('button', { name: /Review/i }));

    await screen.findByRole('region', { name: /Score Summary/i });
    const footer = screen.getByRole('contentinfo');
    await user.click(within(footer).getByRole('link', { name: /Exam Guides/i }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /CA Online Exam Bangladesh Guide & FAQ/i,
      }),
    ).toBeInTheDocument();
    expect(window.location.search).toBe('?tab=guide');
  });

  it('closes History ResultView cleanly on browser popstate back navigation', async () => {
    const user = userEvent.setup();
    render(<App />);

    const startModal = await importTestExamViaModal(user);
    await startModalWithName(user, startModal, 'Sifat Ahmed');
    await user.click(await screen.findByRole('button', { name: /^Finish attempt$/i }));
    await user.click(await screen.findByRole('button', { name: /Submit all and finish/i }));
    const confirmDialog = await screen.findByRole('dialog', { name: /Confirmation/i });
    await user.click(
      within(confirmDialog).getByRole('button', { name: /Submit all and finish/i }),
    );
    await screen.findByRole('region', { name: /Score Summary/i });

    await user.click(screen.getByRole('button', { name: /Back to Exams/i }));
    const navTabs = screen.getByRole('tablist', { name: /Workspace sections/i });
    await user.click(within(navTabs).getByRole('tab', { name: /^History/i }));
    const historySection = screen.getByRole('region', { name: /Recent History/i });
    await user.click(within(historySection).getByRole('button', { name: /Review/i }));
    await screen.findByRole('region', { name: /Score Summary/i });

    // Simulate browser Back to History state (non-ResultView)
    act(() => {
      window.dispatchEvent(
        new PopStateEvent('popstate', {
          state: { tab: 'history', guideSubject: null, __caWorkspace: true, depth: 1 },
        }),
      );
    });

    expect(
      await screen.findByRole('region', { name: /Recent History/i }),
    ).toBeInTheDocument();
  });

  it('switches the top header button from Finish attempt to Submit on the Summary screen and reverts on Return to attempt', async () => {
    const user = userEvent.setup();
    render(<App />);

    const startModal = await importTestExamViaModal(user);
    await startModalWithName(user, startModal, 'Sifat Ahmed');

    const finishBtn = await screen.findByRole('button', { name: /^Finish attempt$/i });
    await user.click(finishBtn);

    const summarySection = await screen.findByRole('region', {
      name: /Summary of attempt/i,
    });
    const header = document.querySelector('header')!;
    const submitHeaderBtn = within(header).getByRole('button', { name: /^Submit$/i });
    expect(submitHeaderBtn).toBeInTheDocument();
    expect(
      within(header).queryByRole('button', { name: /^Finish attempt$/i }),
    ).not.toBeInTheDocument();

    await user.click(submitHeaderBtn);
    const confirmDialog = await screen.findByRole('dialog', { name: /Confirmation/i });
    expect(
      within(confirmDialog).getByRole('button', { name: /Submit all and finish/i }),
    ).toBeInTheDocument();
    await user.click(within(confirmDialog).getByRole('button', { name: /^Cancel$/i }));

    await user.click(
      within(summarySection).getByRole('button', { name: /Return to attempt/i }),
    );
    expect(
      await within(header).findByRole('button', { name: /^Finish attempt$/i }),
    ).toBeInTheDocument();
    expect(
      within(header).queryByRole('button', { name: /^Submit$/i }),
    ).not.toBeInTheDocument();
  });
});
