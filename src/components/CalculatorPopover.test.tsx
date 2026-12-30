import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

  it('does not clear display on Ctrl+C or Cmd+C so users can copy results', async () => {
    const user = userEvent.setup();
    render(<CalculatorPopover open={true} onClose={vi.fn()} />);

    const dialog = screen.getByRole('dialog', { name: 'Calculator' });
    const display = () => screen.getByLabelText('Calculator display').textContent;

    await user.keyboard('987');
    expect(display()).toBe('987');

    fireEvent.keyDown(dialog, { key: 'c', ctrlKey: true });
    expect(display()).toBe('987');

    fireEvent.keyDown(dialog, { key: 'C', metaKey: true });
    expect(display()).toBe('987');

    fireEvent.keyDown(dialog, { key: 'c', altKey: true });
    expect(display()).toBe('987');

    // Plain 'c' still clears all
    await user.keyboard('c');
    expect(display()).toBe('0');
  });

  it('evaluates Enter as Equals when a digit button has focus, while preserving Enter on Close and Clear', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<CalculatorPopover open={true} onClose={onClose} />);

    const display = () => screen.getByLabelText('Calculator display').textContent;

    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    const btn3 = screen.getByRole('button', { name: '3' });
    await user.click(btn3);
    expect(document.activeElement).toBe(btn3);

    // Pressing Enter while digit '3' is focused evaluates 1 + 3 = 4 (never turns 3 into 33)
    await user.keyboard('{Enter}');
    expect(display()).toBe('4');

    // Pressing Enter when Clear all button has focus triggers Clear all
    const clearBtn = screen.getByRole('button', { name: 'Clear all' });
    clearBtn.focus();
    await user.keyboard('{Enter}');
    expect(display()).toBe('0');

    // Pressing Enter when Close button has focus closes the calculator
    const closeBtn = screen.getByRole('button', { name: 'Close calculator' });
    closeBtn.focus();
    await user.keyboard('{Enter}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('starts a fresh operand after Percent and chains operators cleanly', async () => {
    const user = userEvent.setup();
    render(<CalculatorPopover open={true} onClose={vi.fn()} />);

    const display = () => screen.getByLabelText('Calculator display').textContent;

    await user.keyboard('50%');
    expect(display()).toBe('0.5');

    // Typing a digit after % starts a fresh operand instead of appending 0.52
    await user.keyboard('2');
    expect(display()).toBe('2');

    // Chained arithmetic with percent: 10 + 20% (=2) + 5 = 17
    await user.keyboard('c10+20%+5=');
    expect(display()).toBe('17');
  });

  it('prevents scientific notation + decimal from wedging into NaN', async () => {
    const user = userEvent.setup();
    render(<CalculatorPopover open={true} onClose={vi.fn()} />);

    const display = () => screen.getByLabelText('Calculator display').textContent;

    await user.keyboard('1/100000000=');
    expect(display()).toBe('1e-8');

    // Negating scientific notation keeps valid number, and pressing '.' starts fresh '0.'
    await user.click(screen.getByRole('button', { name: 'Toggle sign' }));
    expect(display()).toBe('-1e-8');

    await user.click(screen.getByRole('button', { name: 'Decimal point' }));
    expect(display()).toBe('0.');

    await user.keyboard('5');
    expect(display()).toBe('0.5');
  });

  it('supports starting negative input and negating after selecting an operator', async () => {
    const user = userEvent.setup();
    render(<CalculatorPopover open={true} onClose={vi.fn()} />);

    const display = () => screen.getByLabelText('Calculator display').textContent;

    // Starting negative input from initial 0
    await user.click(screen.getByRole('button', { name: 'Toggle sign' }));
    await user.click(screen.getByRole('button', { name: '5' }));
    expect(display()).toBe('-5');

    // Negating second operand when waitingForOperand is true after '+'
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await user.keyboard('10+');
    await user.click(screen.getByRole('button', { name: 'Toggle sign' }));
    await user.keyboard('3=');
    expect(display()).toBe('7');

    // Negating a completed result
    await user.click(screen.getByRole('button', { name: 'Toggle sign' }));
    expect(display()).toBe('-7');
  });

  it('applies mobile viewport-safe positioning and dismisses when tapping the mobile backdrop', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<CalculatorPopover open={true} onClose={onClose} />);

    const dialog = screen.getByRole('dialog', { name: 'Calculator' });
    expect(dialog.className).toContain('bottom-3');
    expect(dialog.className).toContain('right-3');
    expect(dialog.className).toContain('max-h-[calc(100dvh-5rem)]');
    expect(dialog.className).toContain('overflow-y-auto');

    await user.click(screen.getByTestId('calculator-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
