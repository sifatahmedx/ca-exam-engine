import { describe, expect, it } from 'vitest';
import { isNumericWithinTolerance, parseStrictNumeric } from './numeric';

describe('parseStrictNumeric', () => {
  it('returns empty for empty or whitespace-only input', () => {
    expect(parseStrictNumeric('')).toEqual({ state: 'empty' });
    expect(parseStrictNumeric('   \t\n  ')).toEqual({ state: 'empty' });
  });

  it('parses valid plain integers, negatives, and decimals', () => {
    expect(parseStrictNumeric('220000')).toEqual({ state: 'valid', value: 220000 });
    expect(parseStrictNumeric('  -55000  ')).toEqual({ state: 'valid', value: -55000 });
    expect(parseStrictNumeric('12.75')).toEqual({ state: 'valid', value: 12.75 });
    expect(parseStrictNumeric('-.5')).toEqual({ state: 'valid', value: -0.5 });
    expect(parseStrictNumeric('42.')).toEqual({ state: 'valid', value: 42 });

    const negZero = parseStrictNumeric('-0');
    expect(negZero).toEqual({ state: 'valid', value: 0 });
    if (negZero.state === 'valid') {
      expect(Object.is(negZero.value, -0)).toBe(false);
    }
  });

  it('detects commas with a specific hint', () => {
    expect(parseStrictNumeric('220,000')).toEqual({
      state: 'invalid',
      hint: 'Remove commas (use plain numbers like 220000)',
    });
  });

  it('detects parentheses with a specific hint', () => {
    expect(parseStrictNumeric('(55000)')).toEqual({
      state: 'invalid',
      hint: 'Use a minus sign (-) instead of parentheses for negatives',
    });
  });

  it('rejects currency symbols, letters, spaces, and malformed tokens', () => {
    const expected = {
      state: 'invalid',
      hint: 'Enter a plain number without currency symbols or text',
    } as const;
    expect(parseStrictNumeric('Tk. 500')).toEqual(expected);
    expect(parseStrictNumeric('$100')).toEqual(expected);
    expect(parseStrictNumeric('12 000')).toEqual(expected);
    expect(parseStrictNumeric('1e5')).toEqual(expected);
    expect(parseStrictNumeric('-')).toEqual(expected);
    expect(parseStrictNumeric('.')).toEqual(expected);
  });
});

describe('isNumericWithinTolerance', () => {
  it('checks exact equality when tolerance is omitted or 0', () => {
    expect(isNumericWithinTolerance('756000', 756000)).toBe(true);
    expect(isNumericWithinTolerance(' -98000 ', -98000, 0)).toBe(true);
    expect(isNumericWithinTolerance('756001', 756000)).toBe(false);
    expect(isNumericWithinTolerance('756,000', 756000)).toBe(false);
    expect(isNumericWithinTolerance('', 0)).toBe(false);
  });

  it('handles inclusive tolerance and avoids IEEE 754 boundary drift', () => {
    expect(isNumericWithinTolerance('0.4', 0.3, 0.1)).toBe(true);
    expect(isNumericWithinTolerance('0.2', 0.3, 0.1)).toBe(true);
    expect(isNumericWithinTolerance('0.41', 0.3, 0.1)).toBe(false);
    expect(isNumericWithinTolerance('105', 100, 5)).toBe(true);
    expect(isNumericWithinTolerance('95', 100, 5)).toBe(true);
  });
});
