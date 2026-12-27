export const LATIN_OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export const LATIN_LOWER_OPTION_LABELS = ['a', 'b', 'c', 'd', 'e', 'f'] as const;

export type OptionLabelCase = 'upper' | 'lower';

export function getOptionLabels(
  labelCase: OptionLabelCase = 'upper',
): readonly string[] {
  return labelCase === 'lower' ? LATIN_LOWER_OPTION_LABELS : LATIN_OPTION_LABELS;
}

export function getOptionLabel(
  index: number,
  labelCase: OptionLabelCase = 'upper',
): string {
  const labels = getOptionLabels(labelCase);
  return labels[index] ?? String(index + 1);
}
