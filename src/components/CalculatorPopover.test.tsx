import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalculatorPopover } from './CalculatorPopover';

describe('CalculatorPopover', () => {
  afterEach(() => {
    cleanup();
  });

  it('does not render when closed', () => {
    render(<CalculatorPopover open={false} onClose={vi.fn()} />);
    expect(screen.queryByRole('dialog', { name: 'Calculator' })).toBeNull();
  });

  it('performs basic arithmetic, sign toggle, percentage, backspace, CE, and C', async () => {
    const user = userEvent.setup();
    render(<CalculatorPopover open={true} onClose={vi.fn()} />);

    const display = () => screen.getByLabelText('Calculator display').textContent;

    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: '5' }));
    expect(display()).toBe('125');

    await user.click(screen.getByRole('button', { name: 'Backspace' }));
    expect(display()).toBe('12');

    await user.click(screen.getByRole('button', { name: 'Toggle sign' }));
    expect(display()).toBe('-12');

    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: 'Equals' }));
    expect(display()).toBe('20');

    await user.click(screen.getByRole('button', { name: 'Multiply' }));
    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: 'Percent' }));
    await user.click(screen.getByRole('button', { name: 'Equals' }));
    expect(display()).toBe('5');

    await user.click(screen.getByRole('button', { name: 'Clear entry' }));
    expect(display()).toBe('0');

    await user.click(screen.getByRole('button', { name: '9' }));
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(display()).toBe('0');
  });

  it('supports keyboard input inside the dialog and closes on Escape or Close button', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<CalculatorPopover open={true} onClose={onClose} />);

    const display = () => screen.getByLabelText('Calculator display').textContent;

    await user.keyboard('45+55=');
    expect(display()).toBe('100');

    await user.keyboard('/0=');
    expect(display()).toBe('Error');

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Close calculator' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
