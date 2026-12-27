export type NumericParseResult =
  | { state: 'empty' }
  | { state: 'valid'; value: number }
  | { state: 'invalid'; hint: string };

const STRICT_NUMERIC_RE = /^-?(?:\d+\.?\d*|\.\d+)$/;

/**
 * Parses a strict plain-number string without commas, parentheses, or currency/text.
 */
export function parseStrictNumeric(raw: string): NumericParseResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { state: 'empty' };
  }

  if (STRICT_NUMERIC_RE.test(trimmed)) {
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) {
      return {
        state: 'valid',
        value: Object.is(parsed, -0) ? 0 : parsed,
      };
    }
  }

  if (trimmed.includes(',')) {
    return {
      state: 'invalid',
      hint: 'Remove commas (use plain numbers like 220000)',
    };
  }

  if (trimmed.includes('(') || trimmed.includes(')')) {
    return {
      state: 'invalid',
      hint: 'Use a minus sign (-) instead of parentheses for negatives',
    };
  }

  return {
    state: 'invalid',
    hint: 'Enter a plain number without currency symbols or text',
  };
}

/**
 * Returns true if `raw` parses as a valid plain number within `tolerance` of `correctValue`.
 */
export function isNumericWithinTolerance(
  raw: string,
  correctValue: number,
  tolerance = 0,
): boolean {
  const parsed = parseStrictNumeric(raw);
  if (parsed.state !== 'valid') {
    return false;
  }

  const safeTolerance = Number.isFinite(tolerance) && tolerance > 0 ? tolerance : 0;
  if (safeTolerance === 0) {
    return parsed.value === correctValue;
  }

  return Math.abs(parsed.value - correctValue) <= safeTolerance + 1e-12;
}
