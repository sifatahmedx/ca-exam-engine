import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ExternalLink, Globe, Search, Volume2, X } from 'lucide-react';
import {
  buildGoogleSearchUrl,
  classifySelection,
  isHoverStopWord,
  lookupSelection,
  type ClassifiedSelection,
  type LookupResult,
} from '../utils/selectionLookup';

export interface SelectionLookupPopoverProps {
  containerRef: RefObject<HTMLElement | null>;
  hoverEnabled?: boolean;
}

interface AnchorRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

interface ActivePopoverState {
  selection: ClassifiedSelection;
  anchor: AnchorRect;
  key: string;
  mode: 'selection' | 'hover';
  subject?: string;
}

interface ComputedPosition {
  left: number;
  top: number;
  placement: 'above' | 'below';
}

const MIN_DESKTOP_IPAD_WIDTH_QUERY = '(min-width: 768px)';
const COARSE_POINTER_QUERY = '(pointer: coarse)';
const VIEWPORT_PADDING = 12;
const LOOKUP_CARD_WIDTH = 340;
const SEARCH_BAR_ESTIMATED_WIDTH = 228;
const LOOKUP_CARD_ESTIMATED_HEIGHT = 270;
const SEARCH_BAR_ESTIMATED_HEIGHT = 48;
const HOVER_DWELL_MS = 400;
const HOVER_CLOSE_GRACE_MS = 240;
const INTERACTIVE_SELECTOR = 'button, a, input, textarea, select';
const WORD_CHAR_RE = /[A-Za-z0-9'-]/;
const CORPORATE_SUFFIX_RE = /^\s+(?:Ltd\.?|Limited|Co\.?|Company|Corp\.?|Inc\.?|Group)\b/i;

function getElementFromNode(node: Node | null): Element | null {
  if (!node) return null;
  if (node.nodeType === Node.ELEMENT_NODE) {
    return node as Element;
  }
  return node.parentElement;
}

function isInsideInteractive(node: Node | null, stopAt: HTMLElement): boolean {
  let el = getElementFromNode(node);
  while (el && el !== stopAt) {
    if (el.matches(INTERACTIVE_SELECTOR)) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

const BLOCK_TAGS = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'BR', 'DD', 'DIV', 'DL', 'DT',
  'FIELDSET', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'FORM', 'H1', 'H2', 'H3', 'H4',
  'H5', 'H6', 'HEADER', 'HR', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION',
  'TABLE', 'TD', 'TH', 'TR', 'UL',
]);

function collectBlockAwareText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? '';
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }
  const el = node as Element;
  if (el.tagName === 'BR') {
    return '\n';
  }
  let out = '';
  for (const child of Array.from(el.childNodes)) {
    out += collectBlockAwareText(child);
  }
  return BLOCK_TAGS.has(el.tagName) ? `\n${out}\n` : out;
}

function resolveQuestionContext(node: Node | null): {
  subject?: string;
  contextText?: string;
} {
  const el = getElementFromNode(node);
  const subjectEl = el?.closest('[data-lookup-subject]');
  if (!subjectEl) return {};
  const subject = subjectEl.getAttribute('data-lookup-subject')?.trim() || undefined;
  const contextText = collectBlockAwareText(subjectEl).trim() || undefined;
  return { subject, contextText };
}

function supportsDesktopOrIpad(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(MIN_DESKTOP_IPAD_WIDTH_QUERY).matches;
  }
  return window.innerWidth >= 768;
}

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function' && window.matchMedia(COARSE_POINTER_QUERY).matches) {
    return true;
  }
  return typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
}

function computePosition(
  anchor: AnchorRect,
  cardWidth: number,
  cardHeight: number,
  preferBelow: boolean,
): ComputedPosition {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const safeWidth = Math.min(cardWidth, Math.max(200, vw - VIEWPORT_PADDING * 2));
  const centerX = anchor.left + anchor.width / 2;
  const maxLeft = Math.max(VIEWPORT_PADDING, vw - safeWidth - VIEWPORT_PADDING);
  const left = Math.min(Math.max(centerX - safeWidth / 2, VIEWPORT_PADDING), maxLeft);

  const gap = preferBelow ? 14 : 12;
  const spaceAbove = anchor.top - VIEWPORT_PADDING;
  const spaceBelow = vh - anchor.bottom - VIEWPORT_PADDING;

  let placement: 'above' | 'below';
  if (preferBelow) {
    placement = spaceBelow >= cardHeight || spaceBelow >= spaceAbove ? 'below' : 'above';
  } else {
    placement = spaceAbove >= cardHeight + 4 || spaceAbove >= spaceBelow ? 'above' : 'below';
  }

  let top =
    placement === 'above'
      ? anchor.top - cardHeight - gap
      : anchor.bottom + gap;

  const maxTop = Math.max(VIEWPORT_PADDING, vh - cardHeight - VIEWPORT_PADDING);
  top = Math.min(Math.max(top, VIEWPORT_PADDING), maxTop);

  return { left, top, placement };
}

function isAnchorVisible(anchor: AnchorRect): boolean {
  return anchor.bottom > 0 && anchor.top < window.innerHeight;
}

function isPointNearRect(x: number, y: number, rect: AnchorRect, margin = 6): boolean {
  return (
    x >= rect.left - margin &&
    x <= rect.right + margin &&
    y >= rect.top - margin &&
    y <= rect.bottom + margin
  );
}

interface CaretResult {
  node: Node;
  offset: number;
}

function getCaretFromPoint(clientX: number, clientY: number): CaretResult | null {
  try {
    const doc = document as Document & {
      caretPositionFromPoint?: (
        x: number,
        y: number,
      ) => { offsetNode: Node; offset: number } | null;
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };

    if (typeof doc.caretPositionFromPoint === 'function') {
      const pos = doc.caretPositionFromPoint(clientX, clientY);
      if (pos && pos.offsetNode) {
        return { node: pos.offsetNode, offset: pos.offset };
      }
    }

    if (typeof doc.caretRangeFromPoint === 'function') {
      const range = doc.caretRangeFromPoint(clientX, clientY);
      if (range && range.startContainer) {
        return { node: range.startContainer, offset: range.startOffset };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function getWordAtPoint(
  clientX: number,
  clientY: number,
  container: HTMLElement,
  popoverEl: HTMLElement | null,
): {
  classified: ClassifiedSelection;
  anchor: AnchorRect;
  key: string;
  subject?: string;
  contextText?: string;
} | null {
  const caret = getCaretFromPoint(clientX, clientY);
  if (!caret || caret.node.nodeType !== Node.TEXT_NODE) {
    return null;
  }

  const node = caret.node;
  const parentEl = node.parentElement;
  if (!parentEl || !container.contains(parentEl)) {
    return null;
  }
  if (popoverEl && popoverEl.contains(parentEl)) {
    return null;
  }
  if (isInsideInteractive(node, container)) {
    return null;
  }

  const text = node.textContent ?? '';
  if (!text) return null;

  let idx = Math.max(0, Math.min(caret.offset, text.length));
  if (idx === text.length || !WORD_CHAR_RE.test(text[idx] ?? '')) {
    if (idx > 0 && WORD_CHAR_RE.test(text[idx - 1] ?? '')) {
      idx -= 1;
    } else {
      return null;
    }
  }

  let start = idx;
  while (start > 0 && WORD_CHAR_RE.test(text[start - 1] ?? '')) {
    start -= 1;
  }
  let end = idx + 1;
  while (end < text.length && WORD_CHAR_RE.test(text[end] ?? '')) {
    end += 1;
  }

  // Trim leading/trailing hyphens or apostrophes
  while (start < end && (text[start] === '-' || text[start] === "'")) {
    start += 1;
  }
  while (end > start && (text[end - 1] === '-' || text[end - 1] === "'")) {
    end -= 1;
  }

  if (end - start < 2) return null;

  const rawWord = text.slice(start, end);
  // Skip fictional company names like "ABC Ltd" / "XYZ Limited" / "UMPL Group"
  if (/^[A-Z0-9]{2,8}$/.test(rawWord) && CORPORATE_SUFFIX_RE.test(text.slice(end))) {
    return null;
  }
  const classified = classifySelection(rawWord);
  if (!classified || classified.kind === 'search-only' || isHoverStopWord(classified.cleanedText)) {
    return null;
  }

  let rect: DOMRect;
  try {
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    rect = range.getBoundingClientRect();
  } catch {
    return null;
  }

  if (!rect || rect.width === 0 || rect.height === 0) {
    return null;
  }

  const anchor: AnchorRect = {
    top: rect.top,
    bottom: rect.bottom,
    left: rect.left,
    right: rect.right,
    width: rect.width,
    height: rect.height,
  };

  if (!isPointNearRect(clientX, clientY, anchor, 4)) {
    return null;
  }

  const { subject, contextText } = resolveQuestionContext(node);
  const key = `hover:${classified.kind}:${classified.cleanedText}:${subject ?? ''}`;
  return { classified, anchor, key, subject, contextText };
}

export function SelectionLookupPopover({
  containerRef,
  hoverEnabled = true,
}: SelectionLookupPopoverProps) {
  const [enabled, setEnabled] = useState<boolean>(() => supportsDesktopOrIpad());
  const [active, setActive] = useState<ActivePopoverState | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [position, setPosition] = useState<ComputedPosition | null>(null);
  const [audioError, setAudioError] = useState(false);

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const hoverDwellTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const isPointerDownRef = useRef(false);
  const lastLookupKeyRef = useRef<string | null>(null);
  const activeRef = useRef<ActivePopoverState | null>(null);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const clearSelectionTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const clearHoverDwellTimer = useCallback(() => {
    if (hoverDwellTimerRef.current !== null) {
      window.clearTimeout(hoverDwellTimerRef.current);
      hoverDwellTimerRef.current = null;
    }
  }, []);

  const clearHoverCloseTimer = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const clearAllTimers = useCallback(() => {
    clearSelectionTimer();
    clearHoverDwellTimer();
    clearHoverCloseTimer();
  }, [clearHoverCloseTimer, clearHoverDwellTimer, clearSelectionTimer]);

  const dismiss = useCallback(() => {
    clearAllTimers();
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    lastLookupKeyRef.current = null;
    setActive(null);
    setLoading(false);
    setResult(null);
    setPosition(null);
    setAudioError(false);
  }, [clearAllTimers]);

  const scheduleHoverClose = useCallback(
    (delayMs = HOVER_CLOSE_GRACE_MS) => {
      clearHoverCloseTimer();
      hoverCloseTimerRef.current = window.setTimeout(() => {
        hoverCloseTimerRef.current = null;
        if (activeRef.current?.mode === 'hover') {
          dismiss();
        }
      }, delayMs);
    },
    [clearHoverCloseTimer, dismiss],
  );

  // Close hover card if hoverEnabled is switched off
  useEffect(() => {
    if (!hoverEnabled) {
      clearHoverDwellTimer();
      clearHoverCloseTimer();
      if (activeRef.current?.mode === 'hover') {
        dismiss();
      }
    }
  }, [clearHoverCloseTimer, clearHoverDwellTimer, dismiss, hoverEnabled]);

  // Gate strictly to Desktop & iPad (>= 768px)
  useEffect(() => {
    const syncViewport = () => {
      const next = supportsDesktopOrIpad();
      setEnabled(next);
      if (!next) {
        dismiss();
      }
    };

    syncViewport();

    let mql: MediaQueryList | null = null;
    if (typeof window.matchMedia === 'function') {
      mql = window.matchMedia(MIN_DESKTOP_IPAD_WIDTH_QUERY);
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', syncViewport);
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(syncViewport);
      }
    }
    window.addEventListener('resize', syncViewport);

    return () => {
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', syncViewport);
        } else if (typeof mql.removeListener === 'function') {
          mql.removeListener(syncViewport);
        }
      }
      window.removeEventListener('resize', syncViewport);
    };
  }, [dismiss]);

  const openLookup = useCallback(
    (
      classified: ClassifiedSelection,
      anchor: AnchorRect,
      key: string,
      mode: 'selection' | 'hover',
      subject?: string,
      contextText?: string,
    ) => {
      const isSameKey = lastLookupKeyRef.current === key;
      if (isSameKey && activeRef.current) {
        setActive({
          selection: classified,
          anchor,
          key,
          mode,
          subject,
        });
        return;
      }

      lastLookupKeyRef.current = key;
      setAudioError(false);

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      if (mode === 'hover') {
        if (classified.kind === 'sentence' || classified.kind === 'search-only') {
          lastLookupKeyRef.current = null;
          return;
        }

        const controller = new AbortController();
        abortControllerRef.current = controller;

        lookupSelection(classified, { signal: controller.signal, subject, contextText })
          .then((res) => {
            if (
              controller.signal.aborted ||
              lastLookupKeyRef.current !== key ||
              isPointerDownRef.current ||
              activeRef.current?.mode === 'selection'
            ) {
              return;
            }
            // Silently stay closed on hover if no verified definition exists
            if (res.source === 'none') {
              lastLookupKeyRef.current = null;
              return;
            }
            setActive({
              selection: classified,
              anchor,
              key,
              mode: 'hover',
              subject,
            });
            setResult(res);
            setLoading(false);
          })
          .catch(() => {
            if (lastLookupKeyRef.current === key) {
              lastLookupKeyRef.current = null;
            }
          });
        return;
      }

      // Explicit text selection: always open immediately with loading / Google Search fallback
      setActive({
        selection: classified,
        anchor,
        key,
        mode: 'selection',
        subject,
      });

      if (classified.kind === 'sentence' || classified.kind === 'search-only') {
        setLoading(false);
        setResult(null);
        return;
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setLoading(true);
      setResult(null);

      lookupSelection(classified, { signal: controller.signal, subject, contextText })
        .then((res) => {
          if (controller.signal.aborted || lastLookupKeyRef.current !== key) {
            return;
          }
          setResult(res);
          setLoading(false);
        })
        .catch(() => {
          if (controller.signal.aborted || lastLookupKeyRef.current !== key) {
            return;
          }
          setResult({ source: 'none', reason: 'error' });
          setLoading(false);
        });
    },
    [],
  );

  const readCurrentSelection = useCallback((): {
    classified: ClassifiedSelection;
    anchor: AnchorRect;
    key: string;
    subject?: string;
    contextText?: string;
  } | null => {
    const container = containerRef.current;
    if (!container || !supportsDesktopOrIpad()) return null;

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      return null;
    }

    const range = sel.getRangeAt(0);
    const startEl = getElementFromNode(range.startContainer);
    const endEl = getElementFromNode(range.endContainer);
    if (!startEl || !endEl) return null;

    const popoverEl = popoverRef.current;
    if (popoverEl && (popoverEl.contains(startEl) || popoverEl.contains(endEl))) {
      return null;
    }

    if (!container.contains(startEl) || !container.contains(endEl)) {
      return null;
    }

    if (
      isInsideInteractive(range.startContainer, container) ||
      isInsideInteractive(range.endContainer, container)
    ) {
      return null;
    }

    const classified = classifySelection(sel.toString());
    if (!classified) return null;

    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      return null;
    }

    const anchor: AnchorRect = {
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
      width: rect.width,
      height: rect.height,
    };
    const { subject, contextText } = resolveQuestionContext(range.startContainer);
    const key = `sel:${classified.kind}:${classified.rawText}:${subject ?? ''}`;

    return { classified, anchor, key, subject, contextText };
  }, [containerRef]);

  const applySelection = useCallback(() => {
    const next = readCurrentSelection();
    if (!next) {
      if (activeRef.current?.mode === 'selection') {
        dismiss();
      }
      return;
    }
    clearHoverDwellTimer();
    clearHoverCloseTimer();
    openLookup(
      next.classified,
      next.anchor,
      next.key,
      'selection',
      next.subject,
      next.contextText,
    );
  }, [clearHoverCloseTimer, clearHoverDwellTimer, dismiss, openLookup, readCurrentSelection]);

  const scheduleSelectionCheck = useCallback(
    (delayMs: number) => {
      clearSelectionTimer();
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        applySelection();
      }, delayMs);
    },
    [applySelection, clearSelectionTimer],
  );

  // Selection event listeners (fixed for 2-word drag selections on desktop)
  useEffect(() => {
    if (!enabled) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && popoverRef.current && popoverRef.current.contains(target)) {
        return;
      }
      isPointerDownRef.current = true;
      clearHoverDwellTimer();
      clearHoverCloseTimer();
      if (activeRef.current) {
        dismiss();
      }
    };

    const handleMouseUp = (event: MouseEvent) => {
      isPointerDownRef.current = false;
      const target = event.target as Node | null;
      if (target && popoverRef.current && popoverRef.current.contains(target)) {
        return;
      }
      // Defer to next macrotask so multi-word browser selection is finalized
      scheduleSelectionCheck(0);
    };

    const handleWindowBlur = () => {
      isPointerDownRef.current = false;
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        return;
      }
      if (event.shiftKey || event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        scheduleSelectionCheck(120);
      }
    };

    const handleSelectionChange = () => {
      const touch = isTouchDevice();
      // Never pop up or re-target mid-drag while desktop mouse button is held down
      if (!touch && isPointerDownRef.current) {
        return;
      }

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        if (activeRef.current?.mode === 'selection') {
          clearSelectionTimer();
          debounceTimerRef.current = window.setTimeout(() => {
            debounceTimerRef.current = null;
            const currentSel = window.getSelection();
            if ((!currentSel || currentSel.isCollapsed) && activeRef.current?.mode === 'selection') {
              dismiss();
            }
          }, 120);
        }
        return;
      }

      if (touch) {
        scheduleSelectionCheck(280);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('keyup', handleKeyUp);
    document.addEventListener('selectionchange', handleSelectionChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      clearSelectionTimer();
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('keyup', handleKeyUp);
      document.removeEventListener('selectionchange', handleSelectionChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [
    clearHoverCloseTimer,
    clearHoverDwellTimer,
    clearSelectionTimer,
    dismiss,
    enabled,
    scheduleSelectionCheck,
  ]);

  // Desktop hover-to-lookup listener
  useEffect(() => {
    if (!enabled || !hoverEnabled || isTouchDevice()) return;
    const container = containerRef.current;
    if (!container) return;

    const handleMouseMove = (event: MouseEvent) => {
      if (isPointerDownRef.current) return;
      if (activeRef.current?.mode === 'selection') return;

      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;

      const { clientX, clientY } = event;

      if (
        activeRef.current?.mode === 'hover' &&
        isPointNearRect(clientX, clientY, activeRef.current.anchor, 6)
      ) {
        clearHoverCloseTimer();
        clearHoverDwellTimer();
        return;
      }

      if (activeRef.current?.mode === 'hover') {
        scheduleHoverClose(HOVER_CLOSE_GRACE_MS);
      }

      clearHoverDwellTimer();
      hoverDwellTimerRef.current = window.setTimeout(() => {
        hoverDwellTimerRef.current = null;
        if (isPointerDownRef.current || activeRef.current?.mode === 'selection') {
          return;
        }
        const currentSel = window.getSelection();
        if (currentSel && !currentSel.isCollapsed) {
          return;
        }
        const hit = getWordAtPoint(clientX, clientY, container, popoverRef.current);
        if (!hit) {
          return;
        }
        clearHoverCloseTimer();
        openLookup(
          hit.classified,
          hit.anchor,
          hit.key,
          'hover',
          hit.subject,
          hit.contextText,
        );
      }, HOVER_DWELL_MS);
    };

    const handleMouseLeave = () => {
      clearHoverDwellTimer();
      if (activeRef.current?.mode === 'hover') {
        scheduleHoverClose(HOVER_CLOSE_GRACE_MS);
      }
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      clearHoverDwellTimer();
      clearHoverCloseTimer();
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [
    clearHoverCloseTimer,
    clearHoverDwellTimer,
    containerRef,
    enabled,
    hoverEnabled,
    openLookup,
    scheduleHoverClose,
  ]);

  // Escape dismissal
  useEffect(() => {
    if (!active) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismiss();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [active, dismiss]);

  // Reposition smoothly on window scroll (ignore inner popover scroll)
  useEffect(() => {
    if (!active) return;

    const handleScroll = (event: Event) => {
      if (
        popoverRef.current &&
        event.target instanceof Node &&
        popoverRef.current.contains(event.target)
      ) {
        return;
      }

      if (activeRef.current?.mode === 'hover') {
        dismiss();
        return;
      }

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        dismiss();
        return;
      }

      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0) || !isAnchorVisible(rect)) {
        dismiss();
        return;
      }

      setActive((prev) =>
        prev
          ? {
              ...prev,
              anchor: {
                top: rect.top,
                bottom: rect.bottom,
                left: rect.left,
                right: rect.right,
                width: rect.width,
                height: rect.height,
              },
            }
          : null,
      );
    };

    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [active !== null, dismiss]);

  // Cleanup in-flight lookup on unmount
  useEffect(() => {
    return () => {
      clearAllTimers();
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [clearAllTimers]);

  const isSearchOnlyBar =
    active !== null &&
    (active.selection.kind === 'sentence' ||
      active.selection.kind === 'search-only' ||
      (!loading && result?.source === 'none'));

  // Measure and clamp popover coordinates
  useLayoutEffect(() => {
    if (!active) {
      setPosition(null);
      return;
    }

    const el = popoverRef.current;
    const width =
      el && el.offsetWidth > 0
        ? el.offsetWidth
        : isSearchOnlyBar
          ? SEARCH_BAR_ESTIMATED_WIDTH
          : LOOKUP_CARD_WIDTH;
    const height =
      el && el.offsetHeight > 0
        ? el.offsetHeight
        : isSearchOnlyBar
          ? SEARCH_BAR_ESTIMATED_HEIGHT
          : LOOKUP_CARD_ESTIMATED_HEIGHT;

    setPosition(computePosition(active.anchor, width, height, isTouchDevice()));
  }, [active, isSearchOnlyBar, loading, result]);

  if (!enabled || !active || typeof document === 'undefined') {
    return null;
  }

  const expandedTerm =
    result?.source === 'context'
      ? result.fullForm
      : result?.source === 'glossary'
        ? result.fullForm
        : undefined;
  const googleUrl = buildGoogleSearchUrl(active.selection.rawText, {
    subject: active.subject,
    expandedTerm,
  });
  const initialPosition =
    position ??
    computePosition(
      active.anchor,
      isSearchOnlyBar ? SEARCH_BAR_ESTIMATED_WIDTH : LOOKUP_CARD_WIDTH,
      isSearchOnlyBar ? SEARCH_BAR_ESTIMATED_HEIGHT : LOOKUP_CARD_ESTIMATED_HEIGHT,
      isTouchDevice(),
    );

  const handlePlayAudio = () => {
    if (result?.source !== 'dictionary' || !result.audioUrl) return;
    setAudioError(false);
    try {
      const audio = new Audio(result.audioUrl);
      const maybePromise = audio.play();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => setAudioError(true));
      }
    } catch {
      setAudioError(true);
    }
  };

  const handlePopoverMouseEnter = () => {
    clearHoverCloseTimer();
  };

  const handlePopoverMouseLeave = () => {
    if (activeRef.current?.mode === 'hover') {
      scheduleHoverClose(220);
    }
  };

  if (isSearchOnlyBar) {
    return createPortal(
      <div
        ref={popoverRef}
        role="dialog"
        aria-label="Selection actions"
        onMouseEnter={handlePopoverMouseEnter}
        onMouseLeave={handlePopoverMouseLeave}
        style={{
          left: `${initialPosition.left}px`,
          top: `${initialPosition.top}px`,
        }}
        className="icab-glass-lookup fixed z-50 flex items-center gap-1 rounded-full px-2 py-1.5"
      >
        <a
          href={googleUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0f6cbf] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#0c589c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
        >
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Search on Google</span>
          <ExternalLink className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close lookup"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-[#0f6cbf]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>,
      document.body,
    );
  }

  const isWikipedia = result?.source === 'wikipedia';
  const isGlossary = result?.source === 'glossary';
  const isContext = result?.source === 'context';
  const headerTitle =
    result?.source === 'context' || result?.source === 'glossary'
      ? result.term
      : result?.source === 'dictionary'
        ? result.word
        : result?.source === 'wikipedia'
          ? result.title
          : active.selection.cleanedText;

  return createPortal(
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Word lookup"
      onMouseEnter={handlePopoverMouseEnter}
      onMouseLeave={handlePopoverMouseLeave}
      style={{
        left: `${initialPosition.left}px`,
        top: `${initialPosition.top}px`,
        width: `min(${LOOKUP_CARD_WIDTH}px, calc(100vw - ${VIEWPORT_PADDING * 2}px))`,
      }}
      className="icab-glass-lookup fixed z-50 flex flex-col overflow-hidden rounded-2xl text-slate-900"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-200/70 px-4 pb-2.5 pt-3">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#0f6cbf]">
            {isWikipedia ? (
              <>
                <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Encyclopedia</span>
              </>
            ) : isContext ? (
              <>
                <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>In This Question</span>
              </>
            ) : isGlossary ? (
              <>
                <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>CA Glossary</span>
              </>
            ) : (
              <>
                <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Look Up</span>
              </>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-bold leading-snug text-slate-900">
              {headerTitle}
            </h3>
            {result?.source === 'dictionary' && result.phonetic && (
              <span className="font-mono text-xs text-slate-500">{result.phonetic}</span>
            )}
            {result?.source === 'dictionary' && result.audioUrl && (
              <button
                type="button"
                onClick={handlePlayAudio}
                aria-label="Play pronunciation"
                title={audioError ? 'Audio unavailable' : 'Play pronunciation'}
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-[#0f6cbf] transition-colors hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-[#0f6cbf]"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={dismiss}
          aria-label="Close lookup"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-[#0f6cbf]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="max-h-56 overflow-y-auto px-4 py-3 text-sm leading-relaxed">
        {loading && (
          <div className="space-y-2 py-1" aria-label="Loading definition">
            <div className="h-3 w-20 animate-pulse rounded bg-slate-200/90" />
            <div className="h-3.5 w-full animate-pulse rounded bg-slate-200/80" />
            <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-200/70" />
          </div>
        )}

        {!loading && result?.source === 'context' && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-900">
                {result.fullForm}
              </span>
              {result.category && (
                <span className="rounded-full border border-sky-200/80 bg-sky-50/90 px-2 py-0.5 text-[10px] font-semibold text-[#0a4a82]">
                  {result.category}
                </span>
              )}
            </div>
            {result.definition ? (
              <p className="text-[13px] leading-relaxed text-slate-800">
                {result.definition}
              </p>
            ) : (
              <p className="text-xs italic text-slate-500">Defined in this question.</p>
            )}
          </div>
        )}

        {!loading && result?.source === 'glossary' && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {result.fullForm && (
                <span className="text-xs font-semibold text-slate-700">{result.fullForm}</span>
              )}
              <span className="rounded-full border border-sky-200/80 bg-sky-50/90 px-2 py-0.5 text-[10px] font-semibold text-[#0a4a82]">
                {result.category}
              </span>
            </div>
            <p className="text-[13px] leading-relaxed text-slate-800">{result.definition}</p>
          </div>
        )}

        {!loading && result?.source === 'dictionary' && (
          <div className="space-y-3">
            {result.meanings.map((meaning, idx) => (
              <div key={`${meaning.partOfSpeech}-${idx}`} className="space-y-1.5">
                <div className="text-xs font-semibold italic text-slate-500">
                  {meaning.partOfSpeech}
                </div>
                <ol className="list-decimal space-y-1.5 pl-4 text-[13px] leading-snug text-slate-800">
                  {meaning.definitions.map((def, defIdx) => (
                    <li key={defIdx} className="space-y-0.5">
                      <p>{def.definition}</p>
                      {def.example && (
                        <p className="text-xs italic text-slate-500">“{def.example}”</p>
                      )}
                    </li>
                  ))}
                </ol>
                {meaning.synonyms.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    <span className="text-[11px] font-medium text-slate-500">Similar:</span>
                    {meaning.synonyms.map((syn) => (
                      <span
                        key={syn}
                        className="rounded-full border border-slate-200/90 bg-white/80 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {syn}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {!loading && result?.source === 'wikipedia' && (
          <div className="space-y-2">
            {result.description && (
              <p className="text-xs font-medium text-slate-500">{result.description}</p>
            )}
            <p className="text-[13px] leading-relaxed text-slate-800">{result.extract}</p>
            {result.articleUrl && (
              <a
                href={result.articleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f6cbf] hover:underline"
              >
                <span>Read on Wikipedia</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {!loading && result?.source === 'none' && (
          <p className="text-[13px] text-slate-500">
            {result.reason === 'error'
              ? 'Lookup unavailable right now.'
              : 'No dictionary entry found.'}
          </p>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-slate-200/70 bg-white/55 px-3 py-2">
        <a
          href={googleUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0f6cbf] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0c589c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
        >
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Search on Google</span>
          <ExternalLink className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
        </a>
      </div>
    </div>,
    document.body,
  );
}
