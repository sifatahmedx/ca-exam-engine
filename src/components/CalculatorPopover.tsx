import { useEffect, useRef, useState } from 'react';
import { Delete, X } from 'lucide-react';

export interface CalculatorPopoverProps {
  open: boolean;
  onClose: () => void;
  className?: string;
}

type Operator = '+' | '-' | '*' | '/';

interface CalculatorState {
  display: string;
  accumulator: number | null;
  operator: Operator | null;
  waitingForOperand: boolean;
  operatorPending: boolean;
  error: boolean;
}

const INITIAL_STATE: CalculatorState = {
  display: '0',
  accumulator: null,
  operator: null,
  waitingForOperand: false,
  operatorPending: false,
  error: false,
};

const OPERATOR_SYMBOLS: Record<Operator, string> = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷',
};

function formatCalcNumber(value: number): string {
  if (!Number.isFinite(value)) return 'Error';
  const normalized = Object.is(value, -0) ? 0 : value;
  const rounded = Number(normalized.toPrecision(12));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function applyOperator(left: number, right: number, operator: Operator): number | null {
  switch (operator) {
    case '+':
      return left + right;
    case '-':
      return left - right;
    case '*':
      return left * right;
    case '/':
      return right === 0 ? null : left / right;
  }
}

/**
 * Compact, keyboard-accessible floating basic calculator for active exam Attempts.
 */
export function CalculatorPopover({
  open,
  onClose,
  className = '',
}: CalculatorPopoverProps) {
  const [state, setState] = useState<CalculatorState>(INITIAL_STATE);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleWindowKeyDown);
    return () => window.removeEventListener('keydown', handleWindowKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  function inputDigit(digit: string) {
    setState((prev) => {
      if (prev.error) {
        return { ...INITIAL_STATE, display: digit };
      }
      if (prev.waitingForOperand || /[eE]/.test(prev.display)) {
        return {
          ...prev,
          display: digit,
          waitingForOperand: false,
          operatorPending: false,
        };
      }
      if (prev.display === '0') {
        return { ...prev, display: digit, operatorPending: false };
      }
      if (prev.display === '-0') {
        return { ...prev, display: `-${digit}`, operatorPending: false };
      }
      if (prev.display.length >= 16) {
        return prev;
      }
      return { ...prev, display: `${prev.display}${digit}`, operatorPending: false };
    });
  }

  function inputDecimal() {
    setState((prev) => {
      if (prev.error) {
        return { ...INITIAL_STATE, display: '0.' };
      }
      if (prev.waitingForOperand || /[eE]/.test(prev.display)) {
        return {
          ...prev,
          display: '0.',
          waitingForOperand: false,
          operatorPending: false,
        };
      }
      if (prev.display.includes('.')) {
        return prev;
      }
      return { ...prev, display: `${prev.display}.`, operatorPending: false };
    });
  }

  function toggleSign() {
    setState((prev) => {
      if (prev.error) {
        return { ...INITIAL_STATE, display: '-0' };
      }
      if (prev.operatorPending) {
        return {
          ...prev,
          display: '-0',
          waitingForOperand: false,
          operatorPending: false,
        };
      }
      if (prev.display === '0') {
        return {
          ...prev,
          display: '-0',
          waitingForOperand: false,
          operatorPending: false,
        };
      }
      if (prev.display === '-0') {
        return {
          ...prev,
          display: '0',
          waitingForOperand: false,
          operatorPending: false,
        };
      }
      const next = prev.display.startsWith('-')
        ? prev.display.slice(1)
        : `-${prev.display}`;
      return { ...prev, display: next };
    });
  }

  function applyPercent() {
    setState((prev) => {
      if (prev.error) return prev;
      const current = Number(prev.display);
      if (!Number.isFinite(current)) return prev;

      const percentValue =
        prev.accumulator !== null && (prev.operator === '+' || prev.operator === '-')
          ? (prev.accumulator * current) / 100
          : current / 100;

      return {
        ...prev,
        display: formatCalcNumber(percentValue),
        waitingForOperand: true,
        operatorPending: false,
      };
    });
  }

  function clearAll() {
    setState(INITIAL_STATE);
  }

  function clearEntry() {
    setState((prev) => {
      if (prev.error) return INITIAL_STATE;
      return { ...prev, display: '0', waitingForOperand: false, operatorPending: false };
    });
  }

  function backspace() {
    setState((prev) => {
      if (prev.error) return INITIAL_STATE;
      if (prev.waitingForOperand) return prev;
      if (/[eE]/.test(prev.display)) {
        return { ...prev, display: '0' };
      }
      if (
        prev.display.length <= 1 ||
        (prev.display.length === 2 && prev.display.startsWith('-'))
      ) {
        return { ...prev, display: '0' };
      }
      return { ...prev, display: prev.display.slice(0, -1) };
    });
  }

  function handleOperator(nextOp: Operator) {
    setState((prev) => {
      if (prev.error) return prev;
      const current = Number(prev.display);
      if (!Number.isFinite(current)) return prev;

      if (prev.accumulator !== null && prev.operator && !prev.operatorPending) {
        const result = applyOperator(prev.accumulator, current, prev.operator);
        if (result === null || !Number.isFinite(result)) {
          return {
            display: 'Error',
            accumulator: null,
            operator: null,
            waitingForOperand: true,
            operatorPending: false,
            error: true,
          };
        }
        return {
          display: formatCalcNumber(result),
          accumulator: result,
          operator: nextOp,
          waitingForOperand: true,
          operatorPending: true,
          error: false,
        };
      }

      return {
        ...prev,
        accumulator: current,
        operator: nextOp,
        waitingForOperand: true,
        operatorPending: true,
      };
    });
  }

  function evaluateEquals() {
    setState((prev) => {
      if (prev.error) return prev;
      if (prev.accumulator === null || !prev.operator) {
        return { ...prev, waitingForOperand: true, operatorPending: false };
      }
      const current = Number(prev.display);
      if (!Number.isFinite(current)) return prev;
      const result = applyOperator(prev.accumulator, current, prev.operator);
      if (result === null || !Number.isFinite(result)) {
        return {
          display: 'Error',
          accumulator: null,
          operator: null,
          waitingForOperand: true,
          operatorPending: false,
          error: true,
        };
      }
      return {
        display: formatCalcNumber(result),
        accumulator: null,
        operator: null,
        waitingForOperand: true,
        operatorPending: false,
        error: false,
      };
    });
  }

  function handlePanelKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      inputDigit(e.key);
      return;
    }
    if (e.key === '.') {
      e.preventDefault();
      inputDecimal();
      return;
    }
    if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') {
      e.preventDefault();
      handleOperator(e.key);
      return;
    }
    if (e.key === '%') {
      e.preventDefault();
      applyPercent();
      return;
    }
    if (e.key === '=') {
      e.preventDefault();
      evaluateEquals();
      return;
    }
    if (e.key === 'Enter') {
      const targetEl = e.target as HTMLElement | null;
      const keepNativeEnter = targetEl?.closest('button[data-calc-keep-enter="true"]') !== null;
      if (!keepNativeEnter) {
        e.preventDefault();
        evaluateEquals();
      }
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      backspace();
      return;
    }
    if (e.key === 'Delete') {
      e.preventDefault();
      clearEntry();
      return;
    }
    if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      clearAll();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  }

  const pendingExpression =
    state.accumulator !== null && state.operator
      ? `${formatCalcNumber(state.accumulator)} ${OPERATOR_SYMBOLS[state.operator]}`
      : '';

  const digitButtonClass =
    'h-9 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 active:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f6cbf]';
  const utilityButtonClass =
    'h-9 rounded-lg border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200/80 active:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f6cbf]';
  const operatorButtonClass = (op: Operator) =>
    `h-9 rounded-lg border text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f6cbf] ${
      state.operator === op && state.waitingForOperand
        ? 'border-[#0f6cbf] bg-[#0f6cbf] text-white'
        : 'border-[#b8d4e0] bg-[#e7f3f5] text-[#0a4a82] hover:bg-[#d7ebf0]'
    }`;

  return (
    <>
      {/* Unobtrusive mobile/tablet backdrop so tapping outside dismisses cleanly */}
      <div
        aria-hidden="true"
        data-testid="calculator-backdrop"
        onClick={onClose}
        className="fixed inset-0 z-[35] bg-slate-900/15 lg:hidden"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-label="Calculator"
        aria-modal="false"
        tabIndex={-1}
        onKeyDown={handlePanelKeyDown}
        className={`fixed bottom-3 right-3 sm:bottom-16 sm:right-4 lg:bottom-4 z-40 w-[min(18rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-slate-300 bg-white p-3 shadow-2xl focus:outline-none ${className}`.trim()}
      >
        {/* Header */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Calculator
          </span>
          <button
            type="button"
            data-calc-keep-enter="true"
            onClick={onClose}
            aria-label="Close calculator"
            className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f6cbf]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Display */}
        <div className="mb-2.5 rounded-lg border border-slate-200 bg-slate-900 px-3 py-2 text-right text-white">
          <div
            aria-live="off"
            className="min-h-4 text-[11px] font-medium text-slate-400 tabular-nums"
          >
            {pendingExpression}
          </div>
          <output
            aria-label="Calculator display"
            className="block truncate font-mono text-xl font-semibold tracking-tight tabular-nums"
          >
            {state.display}
          </output>
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            data-calc-keep-enter="true"
            onClick={clearAll}
            aria-label="Clear all"
            className={utilityButtonClass}
          >
            C
          </button>
          <button
            type="button"
            data-calc-keep-enter="true"
            onClick={clearEntry}
            aria-label="Clear entry"
            className={utilityButtonClass}
          >
            CE
          </button>
        <button
          type="button"
          onClick={backspace}
          aria-label="Backspace"
          className={`inline-flex items-center justify-center ${utilityButtonClass}`}
        >
          <Delete className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => handleOperator('/')}
          aria-label="Divide"
          className={operatorButtonClass('/')}
        >
          ÷
        </button>

        {(['7', '8', '9'] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className={digitButtonClass}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('*')}
          aria-label="Multiply"
          className={operatorButtonClass('*')}
        >
          ×
        </button>

        {(['4', '5', '6'] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className={digitButtonClass}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('-')}
          aria-label="Subtract"
          className={operatorButtonClass('-')}
        >
          −
        </button>

        {(['1', '2', '3'] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className={digitButtonClass}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('+')}
          aria-label="Add"
          className={operatorButtonClass('+')}
        >
          +
        </button>

        <button
          type="button"
          onClick={toggleSign}
          aria-label="Toggle sign"
          className={utilityButtonClass}
        >
          +/-
        </button>
        <button
          type="button"
          onClick={() => inputDigit('0')}
          className={digitButtonClass}
        >
          0
        </button>
        <button
          type="button"
          onClick={inputDecimal}
          aria-label="Decimal point"
          className={digitButtonClass}
        >
          .
        </button>
        <button
          type="button"
          onClick={applyPercent}
          aria-label="Percent"
          className={utilityButtonClass}
        >
          %
        </button>

        <button
          type="button"
          onClick={evaluateEquals}
          aria-label="Equals"
          className="col-span-4 h-9 rounded-lg bg-[#0f6cbf] text-sm font-semibold text-white transition-colors hover:bg-[#0c589c] active:bg-[#0a4a82] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0f6cbf]"
        >
          =
        </button>
      </div>
      </div>
    </>
  );
}
