import { describe, expect, it } from 'vitest';
import {
  LATIN_LOWER_OPTION_LABELS,
  LATIN_OPTION_LABELS,
  getOptionLabel,
  getOptionLabels,
} from './optionLabels';

describe('optionLabels', () => {
  it('returns uppercase Latin labels A..F by default', () => {
    expect(getOptionLabels()).toEqual(LATIN_OPTION_LABELS);
    expect(LATIN_OPTION_LABELS).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(getOptionLabel(0)).toBe('A');
    expect(getOptionLabel(5)).toBe('F');
    expect(getOptionLabel(6)).toBe('7');
  });

  it('supports lowercase Latin labels a..f', () => {
    expect(getOptionLabels('lower')).toEqual(LATIN_LOWER_OPTION_LABELS);
    expect(LATIN_LOWER_OPTION_LABELS).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(getOptionLabel(0, 'lower')).toBe('a');
    expect(getOptionLabel(5, 'lower')).toBe('f');
    expect(getOptionLabel(7, 'lower')).toBe('8');
  });
});
