import { useRef } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLookupCache } from '../utils/selectionLookup';
import { SelectionLookupPopover } from './SelectionLookupPopover';

function mockMatchMedia(
  desktop: boolean,
  coarsePointer = false,
  options?: { fineHover?: boolean; mobileSheet?: boolean },
) {
  const fineHover = options?.fineHover ?? !coarsePointer;
  const mobileSheet = options?.mobileSheet ?? !desktop;
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches:
        query === '(min-width: 768px)'
          ? desktop
          : query === '(max-width: 639px)'
            ? mobileSheet
            : query === '(hover: hover) and (pointer: fine)'
              ? fineHover
              : query === '(pointer: coarse)'
                ? coarsePointer
                : query === '(hover: none)'
                  ? !fineHover
                  : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

const DEFAULT_RECT = {
  top: 220,
  bottom: 244,
  left: 300,
  right: 420,
  width: 120,
  height: 24,
  x: 300,
  y: 220,
  toJSON: () => ({}),
} as DOMRect;

function selectTextInNode(node: Node, start: number, end: number) {
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  range.getBoundingClientRect = () => DEFAULT_RECT;

  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

function TestHarness({ hoverEnabled = true }: { hoverEnabled?: boolean }) {
  const reviewRef = useRef<HTMLElement | null>(null);
  return (
    <div>
      <p data-testid="outside">Outside review text example</p>
      <section ref={reviewRef} aria-label="Detailed Question Review">
        <article data-lookup-subject="Information Technology" data-lookup-question-id="q1">
          <p data-testid="inside">
            Depreciation allocates the cost of a tangible asset over its useful life.
          </p>
          <p data-testid="acronym-line">the ERP links back end teams with QZX and HANSA</p>
          <p data-testid="company-line">ABC Ltd bought software</p>
          <p data-testid="context-line">
            Nomination and Remuneration Committee (NRC) reviews policy.
          </p>
          <p data-testid="phrase-line">Professional bureaucracy</p>
          <p data-testid="symbol-line">ICAB’s ISAs cover R&amp;D and P/E plus profit/loss</p>
        </article>
        <article data-lookup-subject="Information Technology" data-lookup-question-id="q2">
          <p data-testid="context-line-2">
            Network Routing Controller (NRC) manages traffic.
          </p>
        </article>
      </section>
      <SelectionLookupPopover containerRef={reviewRef} hoverEnabled={hoverEnabled} />
    </div>
  );
}

describe('SelectionLookupPopover', () => {
  beforeEach(() => {
    clearLookupCache();
    mockMatchMedia(true, false);
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024,
    });
    Object.defineProperty(window, 'innerHeight', {
      writable: true,
      configurable: true,
      value: 768,
    });
    Object.defineProperty(navigator, 'maxTouchPoints', {
      writable: true,
      configurable: true,
      value: 0,
    });
  });

  afterEach(() => {
    cleanup();
    window.getSelection()?.removeAllRanges();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('enables explicit text-selection lookup as a bottom-sheet on mobile phones (< 640px) while keeping hover off', async () => {
    mockMatchMedia(false, true, { fineHover: false, mobileSheet: true });
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 375,
    });
    Object.defineProperty(navigator, 'maxTouchPoints', {
      writable: true,
      configurable: true,
      value: 5,
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            word: 'depreciation',
            meanings: [
              {
                partOfSpeech: 'noun',
                definitions: [
                  {
                    definition: 'A reduction in the value of an asset over time.',
                  },
                ],
              },
            ],
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<TestHarness />);

    const insideText = screen.getByTestId('inside').firstChild!;
    selectTextInNode(insideText, 0, 12);
    fireEvent(document, new Event('selectionchange'));

    const dialog = await screen.findByRole('dialog', { name: 'Word lookup' });
    expect(dialog).toHaveAttribute('data-layout', 'bottom-sheet');
    expect(dialog).toHaveClass('max-w-[calc(100vw-1.5rem)]');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(
        screen.getByText('A reduction in the value of an asset over time.'),
      ).toBeInTheDocument();
    });
  });

  it('keeps hover lookup active and drag-selection flicker-free on Windows touchscreen laptops', async () => {
    vi.useFakeTimers();
    mockMatchMedia(true, false, { fineHover: true, mobileSheet: false });
    Object.defineProperty(navigator, 'maxTouchPoints', {
      writable: true,
      configurable: true,
      value: 10,
    });

    const origGetRect = Range.prototype.getBoundingClientRect;
    Range.prototype.getBoundingClientRect = () => DEFAULT_RECT;
    const doc = document as unknown as {
      caretPositionFromPoint?: (
        x: number,
        y: number,
      ) => { offsetNode: Node; offset: number; getClientRect: () => DOMRect | null } | null;
    };
    const origCaret = doc.caretPositionFromPoint;

    try {
      render(<TestHarness hoverEnabled={true} />);

      // Hover over "ERP" works even when navigator.maxTouchPoints > 0
      const acronymNode = screen.getByTestId('acronym-line').firstChild!;
      doc.caretPositionFromPoint = () => ({
        offsetNode: acronymNode,
        offset: 5,
        getClientRect: () => DEFAULT_RECT,
      });
      fireEvent.mouseMove(screen.getByTestId('acronym-line'), {
        clientX: 320,
        clientY: 230,
      });
      await act(async () => {
        vi.advanceTimersByTime(450);
        await Promise.resolve();
      });

      expect(screen.getByRole('dialog', { name: 'Word lookup' })).toBeInTheDocument();
      expect(screen.getByText('Enterprise Resource Planning')).toBeInTheDocument();

      // Mouse drag mid-selection does NOT pop up prematurely
      fireEvent.mouseDown(screen.getByTestId('acronym-line'));
      selectTextInNode(acronymNode, 14, 18);
      fireEvent(document, new Event('selectionchange'));
      await act(async () => {
        vi.advanceTimersByTime(350);
      });
      expect(screen.queryByRole('dialog', { name: 'Word lookup' })).toBeNull();
    } finally {
      doc.caretPositionFromPoint = origCaret;
      Range.prototype.getBoundingClientRect = origGetRect;
    }
  });

  it('ignores selections made outside the review container', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<TestHarness />);

    const outsideText = screen.getByTestId('outside').firstChild!;
    selectTextInNode(outsideText, 0, 7);
    fireEvent.mouseUp(screen.getByTestId('outside'));

    expect(screen.queryByRole('dialog', { name: 'Word lookup' })).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('shows instant dictionary definition, phonetic, synonyms, and Google link for a single word', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            word: 'depreciation',
            phonetic: '/dɪˌpriː.ʃiˈeɪ.ʃən/',
            meanings: [
              {
                partOfSpeech: 'noun',
                definitions: [
                  {
                    definition: 'A reduction in the value of an asset over time.',
                  },
                ],
                synonyms: ['devaluation', 'decline'],
              },
            ],
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<TestHarness />);

    const insideText = screen.getByTestId('inside').firstChild!;
    selectTextInNode(insideText, 0, 12);
    fireEvent.mouseUp(screen.getByTestId('inside'));

    const dialog = await screen.findByRole('dialog', { name: 'Word lookup' });
    expect(dialog).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(
        screen.getByText('A reduction in the value of an asset over time.'),
      ).toBeInTheDocument();
    });
    expect(screen.getByText('/dɪˌpriː.ʃiˈeɪ.ʃən/')).toBeInTheDocument();
    expect(screen.getByText('devaluation')).toBeInTheDocument();

    const googleLink = screen.getByRole('link', { name: /Search on Google/i });
    expect(googleLink).toHaveAttribute('target', '_blank');
    expect(googleLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(googleLink).toHaveAttribute(
      'href',
      'https://www.google.com/search?q=Depreciation',
    );
  });

  it('does not lose track mid-drag when selecting a 2-word phrase on desktop', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          type: 'standard',
          title: 'Front end and back end',
          description: 'Software terms',
          extract: 'In software engineering, back end refers to the server-side layer.',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<TestHarness />);

    const node = screen.getByTestId('acronym-line').firstChild!;
    fireEvent.mouseDown(screen.getByTestId('acronym-line'));
    selectTextInNode(node, 14, 18); // "back"
    fireEvent(document, new Event('selectionchange'));

    expect(screen.queryByRole('dialog', { name: 'Word lookup' })).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    selectTextInNode(node, 14, 22); // "back end"
    fireEvent(document, new Event('selectionchange'));
    expect(screen.queryByRole('dialog', { name: 'Word lookup' })).toBeNull();

    fireEvent.mouseUp(screen.getByTestId('acronym-line'));

    await waitFor(() => {
      expect(screen.getByText('Front end and back end')).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toContain('back_end');
  });

  it('opens in-question acronym expansion on hover with smart Google Search URL and stays silent on unknown names or ABC Ltd', async () => {
    vi.useFakeTimers();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const origGetRect = Range.prototype.getBoundingClientRect;
    Range.prototype.getBoundingClientRect = () => DEFAULT_RECT;

    const doc = document as unknown as {
      caretPositionFromPoint?: (
        x: number,
        y: number,
      ) => { offsetNode: Node; offset: number; getClientRect: () => DOMRect | null } | null;
    };
    const origCaret = doc.caretPositionFromPoint;

    try {
      const { rerender } = render(<TestHarness hoverEnabled={true} />);

      // Hover over stop-word "the" — stays silently closed
      const acronymNode = screen.getByTestId('acronym-line').firstChild!;
      doc.caretPositionFromPoint = () => ({
        offsetNode: acronymNode,
        offset: 1,
        getClientRect: () => DEFAULT_RECT,
      });
      fireEvent.mouseMove(screen.getByTestId('acronym-line'), {
        clientX: 320,
        clientY: 230,
      });
      await act(async () => {
        vi.advanceTimersByTime(450);
      });
      expect(screen.queryByRole('dialog', { name: 'Word lookup' })).toBeNull();

      // Hover over unknown fictional name "HANSA" — stays silently closed (no popup, no fetch)
      doc.caretPositionFromPoint = () => ({
        offsetNode: acronymNode,
        offset: 42,
        getClientRect: () => DEFAULT_RECT,
      });
      fireEvent.mouseMove(screen.getByTestId('acronym-line'), {
        clientX: 325,
        clientY: 230,
      });
      await act(async () => {
        vi.advanceTimersByTime(450);
      });
      expect(screen.queryByRole('dialog', { name: 'Word lookup' })).toBeNull();

      // Hover over "ABC" in "ABC Ltd" — stays silently closed
      const companyNode = screen.getByTestId('company-line').firstChild!;
      doc.caretPositionFromPoint = () => ({
        offsetNode: companyNode,
        offset: 1,
        getClientRect: () => DEFAULT_RECT,
      });
      fireEvent.mouseMove(screen.getByTestId('company-line'), {
        clientX: 328,
        clientY: 230,
      });
      await act(async () => {
        vi.advanceTimersByTime(450);
      });
      expect(screen.queryByRole('dialog', { name: 'Word lookup' })).toBeNull();

      // Hover over "NRC" inside question containing "Nomination and Remuneration Committee (NRC)"
      const contextNode = screen.getByTestId('context-line').firstChild!;
      doc.caretPositionFromPoint = () => ({
        offsetNode: contextNode,
        offset: 40,
        getClientRect: () => DEFAULT_RECT,
      });
      fireEvent.mouseMove(screen.getByTestId('context-line'), {
        clientX: 332,
        clientY: 230,
      });
      await act(async () => {
        vi.advanceTimersByTime(450);
        await Promise.resolve();
      });

      expect(screen.getByRole('dialog', { name: 'Word lookup' })).toBeInTheDocument();
      expect(screen.getByText('In This Question')).toBeInTheDocument();
      expect(
        screen.getByText('Nomination and Remuneration Committee'),
      ).toBeInTheDocument();
      const googleLink = screen.getByRole('link', { name: /Search on Google/i });
      expect(googleLink).toHaveAttribute(
        'href',
        'https://www.google.com/search?q=Nomination%20and%20Remuneration%20Committee',
      );
      expect(fetchSpy).not.toHaveBeenCalled();

      // Turning hoverEnabled off closes hover popover
      rerender(<TestHarness hoverEnabled={false} />);
      expect(screen.queryByRole('dialog', { name: 'Word lookup' })).toBeNull();
    } finally {
      doc.caretPositionFromPoint = origCaret;
      Range.prototype.getBoundingClientRect = origGetRect;
    }
  });

  it('collapses to compact Search on Google pill when explicitly highlighting an unknown acronym or phrase without an exact article', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<TestHarness />);

    const node = screen.getByTestId('acronym-line').firstChild!;
    selectTextInNode(node, 34, 37); // "QZX"
    fireEvent.mouseUp(screen.getByTestId('acronym-line'));

    await waitFor(() => {
      expect(
        screen.getByRole('dialog', { name: 'Selection actions' }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText('No dictionary entry found.')).toBeNull();
    const googleLink = screen.getByRole('link', { name: /Search on Google/i });
    expect(googleLink).toHaveAttribute(
      'href',
      'https://www.google.com/search?q=QZX%20Information%20Technology',
    );
    expect(fetchSpy).not.toHaveBeenCalled();

    // Multi-word phrase returning 404 collapses cleanly to compact Search on Google pill
    fetchSpy.mockResolvedValueOnce(new Response(null, { status: 404 }));
    const phraseNode = screen.getByTestId('phrase-line').firstChild!;
    selectTextInNode(phraseNode, 0, 'Professional bureaucracy'.length);
    fireEvent.mouseUp(screen.getByTestId('phrase-line'));

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: /Search on Google/i }),
      ).toHaveAttribute(
        'href',
        'https://www.google.com/search?q=Professional%20bureaucracy',
      );
    });
    expect(screen.queryByText('No dictionary entry found.')).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('shows compact Search on Google bar with no fetch for 5+ word sentences', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<TestHarness />);

    const inside = screen.getByTestId('inside');
    const text = inside.textContent ?? '';
    selectTextInNode(inside.firstChild!, 0, text.length);
    fireEvent.mouseUp(inside);

    const dialog = await screen.findByRole('dialog', { name: 'Selection actions' });
    expect(dialog).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    const googleLink = screen.getByRole('link', { name: /Search on Google/i });
    expect(googleLink).toHaveAttribute('target', '_blank');
  });

  it('dismisses on Escape and close button', async () => {
    const user = userEvent.setup();
    render(<TestHarness />);

    const inside = screen.getByTestId('inside');
    const text = inside.textContent ?? '';
    selectTextInNode(inside.firstChild!, 0, text.length);
    fireEvent.mouseUp(inside);

    expect(
      await screen.findByRole('dialog', { name: 'Selection actions' }),
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Selection actions' })).toBeNull();

    selectTextInNode(inside.firstChild!, 0, text.length);
    fireEvent.mouseUp(inside);
    expect(
      await screen.findByRole('dialog', { name: 'Selection actions' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close lookup' }));
    expect(screen.queryByRole('dialog', { name: 'Selection actions' })).toBeNull();
  });

  it('handles hover lookup for curly-apostrophe possessives, symbol acronyms, and separate question containers', async () => {
    vi.useFakeTimers();
    const makeRect = (left: number): DOMRect =>
      ({
        top: 220,
        bottom: 244,
        left,
        right: left + 50,
        width: 50,
        height: 24,
        x: left,
        y: 220,
        toJSON: () => ({}),
      }) as DOMRect;

    let currentRect = makeRect(300);
    const origGetRect = Range.prototype.getBoundingClientRect;
    Range.prototype.getBoundingClientRect = () => currentRect;
    const doc = document as unknown as {
      caretPositionFromPoint?: (
        x: number,
        y: number,
      ) => { offsetNode: Node; offset: number; getClientRect: () => DOMRect | null } | null;
    };
    const origCaret = doc.caretPositionFromPoint;

    try {
      render(<TestHarness hoverEnabled={true} />);
      const symbolNode = screen.getByTestId('symbol-line').firstChild!;
      const symbolText = symbolNode.textContent ?? '';

      // Hover "ICAB’s"
      currentRect = makeRect(300);
      doc.caretPositionFromPoint = () => ({
        offsetNode: symbolNode,
        offset: 2,
        getClientRect: () => currentRect,
      });
      fireEvent.mouseMove(screen.getByTestId('symbol-line'), {
        clientX: 320,
        clientY: 230,
      });
      await act(async () => {
        vi.advanceTimersByTime(450);
        await Promise.resolve();
      });
      expect(
        screen.getByText('Institute of Chartered Accountants of Bangladesh'),
      ).toBeInTheDocument();

      // Hover "R&D"
      currentRect = makeRect(380);
      const rdIndex = symbolText.indexOf('R&D') + 1;
      doc.caretPositionFromPoint = () => ({
        offsetNode: symbolNode,
        offset: rdIndex,
        getClientRect: () => currentRect,
      });
      fireEvent.mouseMove(screen.getByTestId('symbol-line'), {
        clientX: 400,
        clientY: 230,
      });
      await act(async () => {
        vi.advanceTimersByTime(450);
        await Promise.resolve();
      });
      expect(screen.getByText('Research and Development')).toBeInTheDocument();

      // Hover "NRC" in Q1 vs Q2 resolves distinct question-local definitions
      currentRect = makeRect(460);
      const q1Node = screen.getByTestId('context-line').firstChild!;
      doc.caretPositionFromPoint = () => ({
        offsetNode: q1Node,
        offset: 40,
        getClientRect: () => currentRect,
      });
      fireEvent.mouseMove(screen.getByTestId('context-line'), {
        clientX: 480,
        clientY: 230,
      });
      await act(async () => {
        vi.advanceTimersByTime(450);
        await Promise.resolve();
      });
      expect(
        screen.getByText('Nomination and Remuneration Committee'),
      ).toBeInTheDocument();

      currentRect = makeRect(540);
      const q2Node = screen.getByTestId('context-line-2').firstChild!;
      doc.caretPositionFromPoint = () => ({
        offsetNode: q2Node,
        offset: 29,
        getClientRect: () => currentRect,
      });
      fireEvent.mouseMove(screen.getByTestId('context-line-2'), {
        clientX: 560,
        clientY: 230,
      });
      await act(async () => {
        vi.advanceTimersByTime(450);
        await Promise.resolve();
      });
      expect(screen.getByText('Network Routing Controller')).toBeInTheDocument();
    } finally {
      doc.caretPositionFromPoint = origCaret;
      Range.prototype.getBoundingClientRect = origGetRect;
    }
  });

  it('does not abort an identical in-flight hover request when pointer moves within the same word', async () => {
    vi.useFakeTimers();
    let resolveFetch!: (res: Response) => void;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const origGetRect = Range.prototype.getBoundingClientRect;
    Range.prototype.getBoundingClientRect = () => DEFAULT_RECT;
    const doc = document as unknown as {
      caretPositionFromPoint?: (
        x: number,
        y: number,
      ) => { offsetNode: Node; offset: number; getClientRect: () => DOMRect | null } | null;
    };
    const origCaret = doc.caretPositionFromPoint;

    try {
      render(<TestHarness hoverEnabled={true} />);
      const insideNode = screen.getByTestId('inside').firstChild!;
      doc.caretPositionFromPoint = () => ({
        offsetNode: insideNode,
        offset: 4,
        getClientRect: () => DEFAULT_RECT,
      });

      // Start first hover on "Depreciation"
      fireEvent.mouseMove(screen.getByTestId('inside'), {
        clientX: 320,
        clientY: 230,
      });
      await act(async () => {
        vi.advanceTimersByTime(420);
      });
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      // Jiggle pointer over the same word while request is still in-flight
      fireEvent.mouseMove(screen.getByTestId('inside'), {
        clientX: 330,
        clientY: 232,
      });
      await act(async () => {
        vi.advanceTimersByTime(420);
      });
      // Must NOT have aborted & fired a duplicate fetch
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      // Complete original in-flight response
      await act(async () => {
        resolveFetch(
          new Response(
            JSON.stringify([
              {
                word: 'depreciation',
                meanings: [
                  {
                    partOfSpeech: 'noun',
                    definitions: [{ definition: 'Allocation of asset cost.' }],
                  },
                ],
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(screen.getByText('Allocation of asset cost.')).toBeInTheDocument();
    } finally {
      doc.caretPositionFromPoint = origCaret;
      Range.prototype.getBoundingClientRect = origGetRect;
    }
  });
});
