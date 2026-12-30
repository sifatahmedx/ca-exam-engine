import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SegmentedToggle } from './SegmentedToggle';

type Section = 'exams' | 'history';

function Harness({
  initial = 'exams',
  onChangeSpy,
}: {
  initial?: Section;
  onChangeSpy?: (next: Section) => void;
}) {
  const [value, setValue] = useState<Section>(initial);

  return (
    <SegmentedToggle<Section>
      ariaLabel="Workspace sections"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChangeSpy?.(next);
      }}
      options={[
        { value: 'exams', label: 'Exams' },
        { value: 'history', label: 'History', badge: 2 },
      ]}
    />
  );
}

function mockTrackRect(el: HTMLElement) {
  el.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 36,
      width: 200,
      height: 36,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
}

describe('SegmentedToggle', () => {
  afterEach(() => {
    cleanup();
  });

  it('toggles cleanly via regular clicks and updates aria-selected', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const examsTab = screen.getByRole('tab', { name: /Exams/i });
    const historyTab = screen.getByRole('tab', { name: /History/i });

    expect(examsTab).toHaveAttribute('aria-selected', 'true');
    expect(historyTab).toHaveAttribute('aria-selected', 'false');

    await user.click(historyTab);
    expect(examsTab).toHaveAttribute('aria-selected', 'false');
    expect(historyTab).toHaveAttribute('aria-selected', 'true');

    await user.click(examsTab);
    expect(examsTab).toHaveAttribute('aria-selected', 'true');
    expect(historyTab).toHaveAttribute('aria-selected', 'false');
  });

  it('supports click-hold-and-drag toggling past midpoint and snapping back under midpoint', () => {
    const spy = vi.fn();
    render(<Harness onChangeSpy={spy} />);

    const tablist = screen.getByRole('tablist', { name: /Workspace sections/i });
    mockTrackRect(tablist);

    // Drag less than halfway from Exams (40 -> 70): snaps back to Exams
    fireEvent.pointerDown(tablist, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 40 });
    fireEvent.pointerMove(tablist, { pointerId: 1, pointerType: 'mouse', clientX: 70 });
    fireEvent.pointerUp(tablist, { pointerId: 1, pointerType: 'mouse', clientX: 70 });

    expect(screen.getByRole('tab', { name: /Exams/i })).toHaveAttribute('aria-selected', 'true');
    expect(spy).not.toHaveBeenCalled();

    // Drag past midpoint from Exams (40 -> 150): toggles to History
    fireEvent.pointerDown(tablist, { pointerId: 2, pointerType: 'mouse', button: 0, clientX: 40 });
    fireEvent.pointerMove(tablist, { pointerId: 2, pointerType: 'mouse', clientX: 150 });
    fireEvent.pointerUp(tablist, { pointerId: 2, pointerType: 'mouse', clientX: 150 });

    expect(screen.getByRole('tab', { name: /History/i })).toHaveAttribute('aria-selected', 'true');
    expect(spy).toHaveBeenLastCalledWith('history');

    // Drag left past midpoint from History (160 -> 40): toggles back to Exams
    fireEvent.pointerDown(tablist, { pointerId: 3, pointerType: 'mouse', button: 0, clientX: 160 });
    fireEvent.pointerMove(tablist, { pointerId: 3, pointerType: 'mouse', clientX: 40 });
    fireEvent.pointerUp(tablist, { pointerId: 3, pointerType: 'mouse', clientX: 40 });

    expect(screen.getByRole('tab', { name: /Exams/i })).toHaveAttribute('aria-selected', 'true');
    expect(spy).toHaveBeenLastCalledWith('exams');
  });

  it('supports touch tap and touch slide on iPad/Android even when pointer starts on a child button with synthetic click', () => {
    const spy = vi.fn();
    render(<Harness onChangeSpy={spy} />);

    const tablist = screen.getByRole('tablist', { name: /Workspace sections/i });
    const examsTab = screen.getByRole('tab', { name: /Exams/i });
    const historyTab = screen.getByRole('tab', { name: /History/i });
    mockTrackRect(tablist);

    // 1. Touch tap on History with 5px finger jitter (< 8px drag threshold) + delayed synthetic click
    fireEvent.pointerDown(historyTab, {
      pointerId: 10,
      pointerType: 'touch',
      clientX: 150,
      clientY: 18,
    });
    fireEvent.pointerMove(window, {
      pointerId: 10,
      pointerType: 'touch',
      clientX: 154,
      clientY: 19,
    });
    fireEvent.pointerUp(window, {
      pointerId: 10,
      pointerType: 'touch',
      clientX: 154,
      clientY: 19,
    });
    // Mobile browser fires synthetic click after pointerup
    fireEvent.click(historyTab);

    expect(historyTab).toHaveAttribute('aria-selected', 'true');
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith('history');

    // 2. Touch slide from History back to Exams starting on the child button + trailing synthetic click
    fireEvent.pointerDown(historyTab, {
      pointerId: 11,
      pointerType: 'touch',
      clientX: 160,
      clientY: 18,
    });
    fireEvent.pointerMove(window, {
      pointerId: 11,
      pointerType: 'touch',
      clientX: 100,
      clientY: 18,
    });
    fireEvent.pointerMove(window, {
      pointerId: 11,
      pointerType: 'touch',
      clientX: 35,
      clientY: 18,
    });
    fireEvent.pointerUp(window, {
      pointerId: 11,
      pointerType: 'touch',
      clientX: 35,
      clientY: 18,
    });
    // Trailing synthetic click on the original child button must NOT revert to History
    fireEvent.click(historyTab);

    expect(examsTab).toHaveAttribute('aria-selected', 'true');
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenLastCalledWith('exams');
  });

  it('supports ArrowRight and ArrowLeft keyboard navigation', () => {
    render(<Harness />);
    const tablist = screen.getByRole('tablist', { name: /Workspace sections/i });

    fireEvent.keyDown(tablist, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /History/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(tablist, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /Exams/i })).toHaveAttribute('aria-selected', 'true');
  });
});

type TriSection = 'exams' | 'history' | 'guide';

function TriHarness({
  initial = 'exams',
  onChangeSpy,
}: {
  initial?: TriSection;
  onChangeSpy?: (next: TriSection) => void;
}) {
  const [value, setValue] = useState<TriSection>(initial);

  return (
    <SegmentedToggle<TriSection>
      ariaLabel="Workspace tri-sections"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChangeSpy?.(next);
      }}
      options={[
        { value: 'exams', label: 'Exams' },
        { value: 'history', label: 'History', badge: 2 },
        { value: 'guide', label: 'Guide' },
      ]}
    />
  );
}

function mockTriTrackRect(el: HTMLElement) {
  el.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      right: 300,
      bottom: 36,
      width: 300,
      height: 36,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
}

describe('SegmentedToggle (3-option Tri-Toggle)', () => {
  afterEach(() => {
    cleanup();
  });

  it('switches across Exams, History, and Guide via clicks', async () => {
    const user = userEvent.setup();
    render(<TriHarness />);

    const examsTab = screen.getByRole('tab', { name: /Exams/i });
    const historyTab = screen.getByRole('tab', { name: /History/i });
    const guideTab = screen.getByRole('tab', { name: /Guide/i });

    expect(examsTab).toHaveAttribute('aria-selected', 'true');

    await user.click(historyTab);
    expect(historyTab).toHaveAttribute('aria-selected', 'true');

    await user.click(guideTab);
    expect(guideTab).toHaveAttribute('aria-selected', 'true');

    await user.click(examsTab);
    expect(examsTab).toHaveAttribute('aria-selected', 'true');
  });

  it('supports drag toggling between all three segments on a 300px track', () => {
    const spy = vi.fn();
    render(<TriHarness onChangeSpy={spy} />);

    const tablist = screen.getByRole('tablist', { name: /Workspace tri-sections/i });
    mockTriTrackRect(tablist);

    // Drag Exams (0) -> History (1)
    fireEvent.pointerDown(tablist, { pointerId: 21, pointerType: 'mouse', button: 0, clientX: 50 });
    fireEvent.pointerMove(tablist, { pointerId: 21, pointerType: 'mouse', clientX: 150 });
    fireEvent.pointerUp(tablist, { pointerId: 21, pointerType: 'mouse', clientX: 150 });
    expect(screen.getByRole('tab', { name: /History/i })).toHaveAttribute('aria-selected', 'true');
    expect(spy).toHaveBeenLastCalledWith('history');

    // Drag History (1) -> Guide (2)
    fireEvent.pointerDown(tablist, { pointerId: 22, pointerType: 'mouse', button: 0, clientX: 150 });
    fireEvent.pointerMove(tablist, { pointerId: 22, pointerType: 'mouse', clientX: 250 });
    fireEvent.pointerUp(tablist, { pointerId: 22, pointerType: 'mouse', clientX: 250 });
    expect(screen.getByRole('tab', { name: /Guide/i })).toHaveAttribute('aria-selected', 'true');
    expect(spy).toHaveBeenLastCalledWith('guide');

    // Drag Guide (2) -> Exams (0)
    fireEvent.pointerDown(tablist, { pointerId: 23, pointerType: 'mouse', button: 0, clientX: 250 });
    fireEvent.pointerMove(tablist, { pointerId: 23, pointerType: 'mouse', clientX: 50 });
    fireEvent.pointerUp(tablist, { pointerId: 23, pointerType: 'mouse', clientX: 50 });
    expect(screen.getByRole('tab', { name: /Exams/i })).toHaveAttribute('aria-selected', 'true');
    expect(spy).toHaveBeenLastCalledWith('exams');
  });

  it('steps and clamps cleanly with ArrowRight and ArrowLeft across all 3 segments', () => {
    render(<TriHarness />);
    const tablist = screen.getByRole('tablist', { name: /Workspace tri-sections/i });

    fireEvent.keyDown(tablist, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /History/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(tablist, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Guide/i })).toHaveAttribute('aria-selected', 'true');

    // Clamps at last segment
    fireEvent.keyDown(tablist, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Guide/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(tablist, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /History/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(tablist, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /Exams/i })).toHaveAttribute('aria-selected', 'true');

    // Clamps at first segment
    fireEvent.keyDown(tablist, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /Exams/i })).toHaveAttribute('aria-selected', 'true');
  });

  it('implements ARIA roving tabIndex, Home/End keys, and overflow-safe button classes on tabs', () => {
    render(<TriHarness />);
    const tablist = screen.getByRole('tablist', { name: /Workspace tri-sections/i });
    const examsTab = screen.getByRole('tab', { name: /Exams/i });
    const historyTab = screen.getByRole('tab', { name: /History/i });
    const guideTab = screen.getByRole('tab', { name: /Guide/i });

    expect(examsTab).toHaveAttribute('tabindex', '0');
    expect(historyTab).toHaveAttribute('tabindex', '-1');
    expect(guideTab).toHaveAttribute('tabindex', '-1');

    // Overflow protection on narrow 320px screens
    expect(examsTab).toHaveClass('min-w-0', 'overflow-hidden', 'text-ellipsis');

    // End jumps to last tab and updates roving tabIndex + focus
    fireEvent.keyDown(tablist, { key: 'End' });
    expect(guideTab).toHaveAttribute('aria-selected', 'true');
    expect(guideTab).toHaveAttribute('tabindex', '0');
    expect(examsTab).toHaveAttribute('tabindex', '-1');
    expect(guideTab).toHaveFocus();

    // Home jumps back to first tab and updates roving tabIndex + focus
    fireEvent.keyDown(tablist, { key: 'Home' });
    expect(examsTab).toHaveAttribute('aria-selected', 'true');
    expect(examsTab).toHaveAttribute('tabindex', '0');
    expect(guideTab).toHaveAttribute('tabindex', '-1');
    expect(examsTab).toHaveFocus();
  });

  it('keeps variant="group" buttons individually tabbable without roving tabIndex=-1', () => {
    render(
      <SegmentedToggle<'one' | 'all'>
        ariaLabel="Display mode"
        variant="group"
        value="one"
        onChange={vi.fn()}
        options={[
          { value: 'one', label: 'One by one' },
          { value: 'all', label: 'All' },
        ]}
      />,
    );

    const oneBtn = screen.getByRole('button', { name: 'One by one' });
    const allBtn = screen.getByRole('button', { name: 'All' });
    expect(oneBtn).not.toHaveAttribute('tabindex');
    expect(allBtn).not.toHaveAttribute('tabindex');
  });
});
