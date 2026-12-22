import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_CA_EXAM } from '../test/fixtures';
import { StartExamModal } from './StartExamModal';

describe('StartExamModal', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('requires Your Name, displays question/mark details without negative mark or AI warning, and passes meta', async () => {
    const user = userEvent.setup();
    const onStartExam = vi.fn();

    render(
      <StartExamModal
        stagedExam={{
          exam: TEST_CA_EXAM,
          examSlug: 'icab-accounting-sample',
          overrides: { durationMinutes: 90, passPercentage: 50 },
        }}
        onClose={vi.fn()}
        onStartExam={onStartExam}
      />,
    );

    expect(screen.queryByText(/Unofficial AI Key/i)).toBeNull();
    expect(screen.getByText('21')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Negative Mark/i)).toBeNull();

    const startButton = screen.getByRole('button', { name: 'Start Exam' });
    expect(startButton).toBeDisabled();

    await user.type(screen.getByLabelText(/Your Name/i), '  Sifat Ahmed  ');
    expect(startButton).toBeEnabled();

    const durationInput = screen.getByLabelText('Duration (minutes)');
    await user.clear(durationInput);
    await user.type(durationInput, '75');
    await user.click(startButton);

    expect(onStartExam).toHaveBeenCalledWith(
      TEST_CA_EXAM,
      { durationMinutes: 75, passPercentage: 50 },
      undefined,
      { examSlug: 'icab-accounting-sample', studentName: 'Sifat Ahmed' },
    );
  });

  it('caps duration override at 120 minutes max and rejects durations above 120', async () => {
    const user = userEvent.setup();
    const onStartExam = vi.fn();

    render(
      <StartExamModal
        stagedExam={{
          exam: TEST_CA_EXAM,
          examSlug: 'icab-accounting-sample',
          overrides: { durationMinutes: 180, passPercentage: 50 },
        }}
        onClose={vi.fn()}
        onStartExam={onStartExam}
      />,
    );

    const durationInput = screen.getByLabelText('Duration (minutes)');
    expect(durationInput).toHaveValue(120);

    await user.type(screen.getByLabelText(/Your Name/i), 'Sifat Ahmed');
    const startButton = screen.getByRole('button', { name: 'Start Exam' });
    expect(startButton).toBeEnabled();

    await user.clear(durationInput);
    await user.type(durationInput, '121');
    expect(startButton).toBeDisabled();
    expect(screen.getByText(/1–120/i)).toBeInTheDocument();

    await user.clear(durationInput);
    await user.type(durationInput, '120');
    expect(startButton).toBeEnabled();
    await user.click(startButton);

    expect(onStartExam).toHaveBeenCalledWith(
      TEST_CA_EXAM,
      { durationMinutes: 120, passPercentage: 50 },
      undefined,
      { examSlug: 'icab-accounting-sample', studentName: 'Sifat Ahmed' },
    );
  });
});
