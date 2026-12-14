import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEST_CA_EXAM } from '../test/fixtures';
import { StartExamModal } from './StartExamModal';

describe('StartExamModal', () => {
  afterEach(() => {
    cleanup();
  });

  it('displays question count, total marks, pass threshold, AI key notice, and editable duration without negative mark', async () => {
    const user = userEvent.setup();
    const onStartExam = vi.fn();

    render(
      <StartExamModal
        stagedExam={{
          exam: TEST_CA_EXAM,
          overrides: { durationMinutes: 60, passPercentage: 50 },
        }}
        onClose={vi.fn()}
        onStartExam={onStartExam}
      />,
    );

    expect(screen.getByText('Unofficial AI Key')).toBeInTheDocument();
    expect(screen.getByText('21')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Negative Mark/i)).toBeNull();

    const durationInput = screen.getByLabelText('Duration (minutes)');
    await user.clear(durationInput);
    await user.type(durationInput, '75');
    await user.click(screen.getByRole('button', { name: 'Start Exam' }));

    expect(onStartExam).toHaveBeenCalledWith(
      TEST_CA_EXAM,
      { durationMinutes: 75, passPercentage: 50 },
      undefined,
    );
  });
});
