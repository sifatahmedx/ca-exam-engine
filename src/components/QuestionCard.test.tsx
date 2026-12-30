import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stripAnswerSecrets } from '../domain/parser';
import type { AnswerValue } from '../domain/types';
import { TEST_CA_EXAM } from '../test/fixtures';
import {
  getQuestionStatus,
  hasAnyQuestionAnswer,
  isQuestionAnswered,
  isQuestionPartiallyAnswered,
  NonScenarioAttemptQuestion,
  QuestionCard,
} from './QuestionCard';

const attemptExam = stripAnswerSecrets(TEST_CA_EXAM);

function getNonScenarioQuestion(id: number): NonScenarioAttemptQuestion {
  const q = attemptExam.questions.find((item) => item.id === id);
  if (!q || q.kind === 'scenario') {
    throw new Error(`Expected non-scenario question #${id}`);
  }
  return q;
}

describe('QuestionCard', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders single-choice with Moodle metadata, lowercase labels, radio inputs, and Clear my choice', async () => {
    const user = userEvent.setup();
    const q = getNonScenarioQuestion(2);
    const onAnswerChange = vi.fn();
    const onClearAnswer = vi.fn();
    const onToggleFlag = vi.fn();

    const { rerender } = render(
      <QuestionCard
        question={q}
        displayIndex={1}
        answer={undefined}
        isFlagged={false}
        onAnswerChange={onAnswerChange}
        onClearAnswer={onClearAnswer}
        onToggleFlag={onToggleFlag}
      />,
    );

    expect(screen.getByText('Question')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('Not yet answered')).toBeInTheDocument();
    expect(screen.getByText('Marked out of 2.00')).toBeInTheDocument();
    expect(screen.getByText('a.')).toBeInTheDocument();
    expect(screen.getByText('b.')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /IAS 7/i }));
    expect(onAnswerChange).toHaveBeenCalledWith(q.id, {
      kind: 'single-choice',
      selectedIndex: 1,
    });

    await user.click(screen.getByRole('button', { name: /Flag question/i }));
    expect(onToggleFlag).toHaveBeenCalledWith(q.id);

    rerender(
      <QuestionCard
        question={q}
        displayIndex={1}
        answer={{ kind: 'single-choice', selectedIndex: 1 }}
        isFlagged={true}
        onAnswerChange={onAnswerChange}
        onClearAnswer={onClearAnswer}
        onToggleFlag={onToggleFlag}
      />,
    );

    expect(screen.getByText('Answer saved')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Remove flag/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('button', { name: /Clear my choice/i }));
    expect(onClearAnswer).toHaveBeenCalledWith(q.id);
  });

  it('enforces requiredSelections limit on multiple-response checkboxes', async () => {
    const user = userEvent.setup();
    const q = getNonScenarioQuestion(3);

    function Harness() {
      const [answer, setAnswer] = useState<AnswerValue | undefined>(undefined);
      return (
        <QuestionCard
          question={q}
          displayIndex={2}
          answer={answer}
          isFlagged={false}
          onAnswerChange={(_, next) => setAnswer(next)}
          onClearAnswer={() => setAnswer(undefined)}
          onToggleFlag={vi.fn()}
        />
      );
    }

    render(<Harness />);

    expect(screen.getByText('Select 2')).toBeInTheDocument();
    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(checkboxes).toHaveLength(4);

    await user.click(checkboxes[0]);
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].disabled).toBe(false);

    await user.click(checkboxes[2]);
    expect(checkboxes[2].checked).toBe(true);
    expect(checkboxes[1].disabled).toBe(true);
    expect(checkboxes[3].disabled).toBe(true);

    // Unchecking one re-enables the others
    await user.click(checkboxes[0]);
    expect(checkboxes[1].disabled).toBe(false);
    expect(checkboxes[3].disabled).toBe(false);
  });

  it('renders inline select-blank dropdowns directly inside the template sentence', async () => {
    const user = userEvent.setup();
    const q = getNonScenarioQuestion(5);
    const onAnswerChange = vi.fn();

    render(
      <QuestionCard
        question={q}
        displayIndex={3}
        answer={undefined}
        isFlagged={false}
        onAnswerChange={onAnswerChange}
        onClearAnswer={vi.fn()}
        onToggleFlag={vi.fn()}
      />,
    );

    const blank1 = screen.getByLabelText('Question 3 blank 1');
    const blank2 = screen.getByLabelText('Question 3 blank 2');

    await user.selectOptions(blank1, '0');
    expect(onAnswerChange).toHaveBeenCalledWith(q.id, {
      kind: 'select-blank',
      blanks: { b1: 0 },
    });

    await user.selectOptions(blank2, '1');
    expect(onAnswerChange).toHaveBeenLastCalledWith(q.id, {
      kind: 'select-blank',
      blanks: { b2: 1 },
    });
  });

  it('uses strict plain numeric input with live inline warning for commas or parentheses', async () => {
    const user = userEvent.setup();
    const q = getNonScenarioQuestion(6);

    function Harness() {
      const [answer, setAnswer] = useState<AnswerValue | undefined>(undefined);
      return (
        <QuestionCard
          question={q}
          displayIndex={4}
          answer={answer}
          isFlagged={false}
          onAnswerChange={(_, next) => setAnswer(next)}
          onClearAnswer={() => setAnswer(undefined)}
          onToggleFlag={vi.fn()}
        />
      );
    }

    render(<Harness />);

    const input = screen.getByLabelText('Numeric answer for Question 4') as HTMLInputElement;
    expect(input.type).toBe('text');
    expect(screen.getByText('Tk.')).toBeInTheDocument();

    await user.type(input, '330,000');
    expect(screen.getByRole('alert')).toHaveTextContent(/Remove commas/i);

    await user.clear(input);
    await user.type(input, '(5000)');
    expect(screen.getByRole('alert')).toHaveTextContent(/minus sign/i);

    await user.clear(input);
    await user.type(input, '330000');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders multi-part questions with sub-parts, tables, and helper state checks', async () => {
    const user = userEvent.setup();
    const baseMultiPart = getNonScenarioQuestion(4);
    const q: NonScenarioAttemptQuestion = {
      ...baseMultiPart,
      tables: [
        {
          columns: ['Item', 'Tk.'],
          rows: [{ label: 'Inventory cost', values: ['45,000'], kind: 'line' }],
        },
      ],
    };

    function Harness() {
      const [answer, setAnswer] = useState<AnswerValue | undefined>(undefined);
      return (
        <div>
          <span data-testid="answered">{String(isQuestionAnswered(q, answer))}</span>
          <span data-testid="partial">
            {String(isQuestionPartiallyAnswered(q, answer))}
          </span>
          <span data-testid="any">{String(hasAnyQuestionAnswer(q, answer))}</span>
          <QuestionCard
            question={q}
            displayIndex={5}
            answer={answer}
            isFlagged={false}
            onAnswerChange={(_, next) => setAnswer(next)}
            onClearAnswer={() => setAnswer(undefined)}
            onToggleFlag={vi.fn()}
          />
        </div>
      );
    }

    render(<Harness />);

    expect(screen.getByText('Inventory cost')).toBeInTheDocument();
    expect(screen.getByTestId('answered').textContent).toBe('false');
    expect(screen.getByTestId('partial').textContent).toBe('false');

    await user.click(screen.getByRole('radio', { name: /True/i }));
    expect(screen.getByTestId('answered').textContent).toBe('false');
    expect(screen.getByTestId('partial').textContent).toBe('true');
    expect(screen.getByTestId('any').textContent).toBe('true');

    const partBInput = screen.getByLabelText('Question 5 b) Closing inventory amount');
    await user.type(partBInput, '45000');
    expect(screen.getByTestId('answered').textContent).toBe('true');
    expect(screen.getByTestId('partial').textContent).toBe('false');
  });

  it('guards dynamic ID lookups against Object.prototype keys like toString and constructor', () => {
    const selectBlankQ: NonScenarioAttemptQuestion = {
      id: 901,
      subject: 'Accounting',
      marks: 2,
      kind: 'select-blank',
      question: 'Complete the sentence.',
      template: 'Value is {{toString}} and {{constructor}}.',
      blanks: [
        { id: 'toString', options: ['Debit', 'Credit'] },
        { id: 'constructor', options: ['Asset', 'Liability'] },
      ],
    };

    expect(getQuestionStatus(selectBlankQ, { kind: 'select-blank', blanks: {} })).toBe(
      'unanswered',
    );

    const multiPartQ: NonScenarioAttemptQuestion = {
      id: 902,
      subject: 'Accounting',
      marks: 2,
      kind: 'multi-part',
      question: 'Multi-part proto safety.',
      parts: [
        { id: 'toString', kind: 'numeric', prompt: 'Enter amount' },
        { id: 'constructor', kind: 'single-choice', options: ['Yes', 'No'] },
      ],
    };

    expect(getQuestionStatus(multiPartQ, { kind: 'multi-part', parts: {} })).toBe(
      'unanswered',
    );

    render(
      <QuestionCard
        question={multiPartQ}
        displayIndex={9}
        answer={{ kind: 'multi-part', parts: {} }}
        isFlagged={false}
        onAnswerChange={vi.fn()}
        onClearAnswer={vi.fn()}
        onToggleFlag={vi.fn()}
      />,
    );

    expect(screen.getByText('Not yet answered')).toBeInTheDocument();
  });

  it('resolves exhibits via shared resolver in reference order and applies mobile-safe classes', () => {
    const baseNumeric = getNonScenarioQuestion(6);
    const qWithExhibits: NonScenarioAttemptQuestion = {
      ...baseNumeric,
      exhibitIds: ['ex-second', 'ex-first'],
    };
    const examExhibits = [
      { id: 'ex-first', title: 'Exhibit First' },
      { id: 'ex-second', title: 'Exhibit Second' },
    ];

    render(
      <QuestionCard
        question={qWithExhibits}
        displayIndex={6}
        answer={undefined}
        isFlagged={false}
        examExhibits={examExhibits}
        onAnswerChange={vi.fn()}
        onClearAnswer={vi.fn()}
        onToggleFlag={vi.fn()}
      />,
    );

    const article = screen.getByRole('article', { name: 'Question 6' });
    expect(article.className).toContain('scroll-mt-36');
    expect(article.className).toContain('sm:scroll-mt-24');

    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(['Exhibit Second', 'Exhibit First']);

    const input = screen.getByLabelText('Numeric answer for Question 6');
    expect(input.className).toContain('w-full');
    expect(input.className).toContain('max-w-[12rem]');
    expect(input.className).toContain('min-w-0');
    expect(input.className).toContain('text-base');
    expect(input.className).toContain('sm:text-sm');

    cleanup();

    const qSelectBlank = getNonScenarioQuestion(5);
    render(
      <QuestionCard
        question={qSelectBlank}
        displayIndex={5}
        answer={undefined}
        isFlagged={false}
        onAnswerChange={vi.fn()}
        onClearAnswer={vi.fn()}
        onToggleFlag={vi.fn()}
      />,
    );

    const blankSelect = screen.getByLabelText('Question 5 blank 1');
    expect(blankSelect.className).toContain('max-w-full');
    expect(blankSelect.className).toContain('text-base');
    expect(blankSelect.className).toContain('sm:text-sm');
  });
});
