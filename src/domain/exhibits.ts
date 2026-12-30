import type { Exhibit } from './types';

/**
 * Resolves exhibits referenced by a Question via `exhibitId` and `exhibitIds`
 * in reference order (deduplicated), followed by any unique inline scenario
 * `question.exhibits`.
 */
export function resolveQuestionExhibits(
  question: {
    exhibitId?: string;
    exhibitIds?: readonly string[];
    exhibits?: readonly Exhibit[];
  },
  examExhibits?: readonly Exhibit[],
): Exhibit[] {
  const result: Exhibit[] = [];
  const seenIds = new Set<string>();
  const examExhibitMap = new Map((examExhibits ?? []).map((ex) => [ex.id, ex]));

  const refIds: string[] = [];
  if (question.exhibitId) {
    refIds.push(question.exhibitId);
  }
  for (const id of question.exhibitIds ?? []) {
    refIds.push(id);
  }

  for (const id of refIds) {
    if (seenIds.has(id)) continue;
    const found = examExhibitMap.get(id);
    if (found) {
      seenIds.add(id);
      result.push(found);
    }
  }

  for (const exhibit of question.exhibits ?? []) {
    if (seenIds.has(exhibit.id)) continue;
    seenIds.add(exhibit.id);
    result.push(exhibit);
  }

  return result;
}
