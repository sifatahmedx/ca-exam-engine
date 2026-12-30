import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveQuestionExhibits } from '../domain/exhibits';
import { stripAnswerSecrets } from '../domain/parser';
import type { AnswerValue } from '../domain/types';
import { TEST_CA_EXAM } from '../test/fixtures';
import {
  AttemptScenarioQuestion,
  ScenarioWorkspace,
} from './ScenarioWorkspace';

const attemptExam = stripAnswerSecrets(TEST_CA_EXAM);

function getScenarioQuestion(): AttemptScenarioQuestion {
  const q = attemptExam.questions.find((item) => item.kind === 'scenario');
  if (!q || q.kind !== 'scenario') {
    throw new Error('Expected scenario question in TEST_CA_EXAM');
  }
  return q;
}

describe('ScenarioWorkspace', () => {
  afterEach(() => {
    cleanup();
  });

  it('resolves exhibits from both exam.exhibits and question.exhibits without duplicates', () => {
    const base = getScenarioQuestion();
    const withLocalExhibit: AttemptScenarioQuestion = {
      ...base,
      exhibits: [
        { id: 'ex-sofp', title: 'Duplicate SOFP' },
        { id: 'ex-local', title: 'Local Note Exhibit', notes: ['Note 1'] },
      ],
    };

    const resolved = resolveQuestionExhibits(withLocalExhibit, attemptExam.exhibits);
    expect(resolved.map((e) => e.id)).toEqual(['ex-sofp', 'ex-local']);
  });

  it('renders split-pane exhibits and pro-forma rows without auto-summing subtotals or totals', async () => {
    const user = userEvent.setup();
    const q: AttemptScenarioQuestion = {
      ...getScenarioQuestion(),
      proForma: {
        ...getScenarioQuestion().proForma,
        rows: [
          ...getScenarioQuestion().proForma.rows,
          { id: 'r-note', kind: 'note', label: 'Working capital memo', value: 'N/A' },
          {
            id: 'r-combo',
            kind: 'dropdown-numeric',
            label: 'Financing movement',
            options: ['Inflow', 'Outflow'],
            unitPrefix: 'Tk.',
          },
        ],
      },
    };

    function Harness() {
      const [answer, setAnswer] = useState<AnswerValue | undefined>(undefined);
      const [flagged, setFlagged] = useState(false);
      return (
        <ScenarioWorkspace
          question={q}
          displayIndex={1}
          examExhibits={attemptExam.exhibits}
          answer={answer}
          isFlagged={flagged}
          onAnswerChange={(_, next) => setAnswer(next)}
          onClearAnswer={() => setAnswer(undefined)}
          onToggleFlag={() => setFlagged((prev) => !prev)}
        />
      );
    }

    render(<Harness />);

    // Exhibit from exam.exhibits is rendered
    expect(screen.getByText('Exhibit 1: Statement of Financial Position')).toBeInTheDocument();
    expect(screen.getByText('a) Depreciation for the year was Tk. 100,000.')).toBeInTheDocument();

    // Mobile tab switcher switches tab aria-selected
    const proformaTab = screen.getByRole('tab', { name: /Pro-forma Statement/i });
    await user.click(proformaTab);
    expect(proformaTab).toHaveAttribute('aria-selected', 'true');

    // Numeric input validates strictly and NEVER auto-sums the total row
    const depInput = screen.getByLabelText('Depreciation adjustment') as HTMLInputElement;
    const totalInput = screen.getByLabelText('Cash at end of year') as HTMLInputElement;

    await user.type(depInput, '100,000');
    expect(screen.getByRole('alert')).toHaveTextContent(/Remove commas/i);
    expect(totalInput.value).toBe('');

    await user.clear(depInput);
    await user.type(depInput, '100000');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(totalInput.value).toBe('');

    // Dropdown and dropdown-numeric rows work independently
    await user.selectOptions(screen.getByLabelText('Cash flow direction'), '0');
    await user.selectOptions(screen.getByLabelText('Financing movement selection'), '1');
    await user.type(screen.getByLabelText('Financing movement amount'), '-300000');

    // Flag and Clear my choice work
    await user.click(screen.getByRole('button', { name: 'Flag question' }));
    expect(screen.getByRole('button', { name: 'Remove flag' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Clear my choice' }));
    expect(depInput.value).toBe('');
    expect((screen.getByLabelText('Financing movement amount') as HTMLInputElement).value).toBe(
      '',
    );
  });

  it('calls onToggleFlag with the question id', async () => {
    const user = userEvent.setup();
    const q = getScenarioQuestion();
    const onToggleFlag = vi.fn();

    render(
      <ScenarioWorkspace
        question={q}
        displayIndex={1}
        examExhibits={attemptExam.exhibits}
        answer={undefined}
        isFlagged={false}
        onAnswerChange={vi.fn()}
        onClearAnswer={vi.fn()}
        onToggleFlag={onToggleFlag}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Flag question' }));
    expect(onToggleFlag).toHaveBeenCalledWith(q.id);
  });

  it('supports keyboard ArrowLeft/ArrowRight navigation with roving tabIndex on mobile view tabs', async () => {
    const user = userEvent.setup();
    const q = getScenarioQuestion();

    render(
      <ScenarioWorkspace
        question={q}
        displayIndex={1}
        examExhibits={attemptExam.exhibits}
        answer={undefined}
        isFlagged={false}
        onAnswerChange={vi.fn()}
        onClearAnswer={vi.fn()}
        onToggleFlag={vi.fn()}
      />,
    );

    const exhibitsTab = screen.getByRole('tab', { name: /Exhibits/i });
    const proformaTab = screen.getByRole('tab', { name: /Pro-forma Statement/i });

    expect(exhibitsTab).toHaveAttribute('tabindex', '0');
    expect(proformaTab).toHaveAttribute('tabindex', '-1');

    exhibitsTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(proformaTab).toHaveAttribute('aria-selected', 'true');
    expect(proformaTab).toHaveAttribute('tabindex', '0');
    expect(exhibitsTab).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(proformaTab);

    await user.keyboard('{ArrowLeft}');
    expect(exhibitsTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(exhibitsTab);
  });

  it('guards against Object.prototype row IDs and applies responsive mobile classes', () => {
    const base = getScenarioQuestion();
    const protoQuestion: AttemptScenarioQuestion = {
      ...base,
      proForma: {
        ...base.proForma,
        rows: [
          {
            id: 'toString',
            kind: 'numeric',
            label: 'Proto-safe numeric row',
            indent: 2,
          },
          {
            id: 'constructor',
            kind: 'dropdown',
            label: 'Proto-safe dropdown row',
            options: ['Inflow', 'Outflow'],
            indent: 1,
          },
        ],
      },
    };

    const { container } = render(
      <ScenarioWorkspace
        question={protoQuestion}
        displayIndex={1}
        examExhibits={attemptExam.exhibits}
        answer={{ kind: 'scenario', rows: {} }}
        isFlagged={false}
        onAnswerChange={vi.fn()}
        onClearAnswer={vi.fn()}
        onToggleFlag={vi.fn()}
      />,
    );

    expect(screen.getByText('0 / 2 filled')).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Question 1' }).className).toContain(
      'scroll-mt-36',
    );

    const numericRow = container.querySelector('tr[data-row-kind="numeric"]');
    expect(numericRow?.className).toContain('flex-col');
    expect(numericRow?.className).toContain('min-[480px]:table-row');

    const numericInput = screen.getByLabelText('Proto-safe numeric row');
    expect(numericInput.className).toContain('text-base');
    expect(numericInput.className).toContain('sm:text-sm');

    const dropdown = screen.getByLabelText('Proto-safe dropdown row');
    expect(dropdown.className).toContain('text-base');
    expect(dropdown.className).toContain('sm:text-sm');
  });
});
