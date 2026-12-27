/**
 * Generic, title-driven exam sequencing helpers.
 *
 * Intentionally avoids any hardcoded exam names, slugs, or subject order so
 * exams fetched from the database, bundled locally, or added by users sort
 * naturally by progression indicators found in their titles.
 */

export interface ExamSequenceKey {
  stageRank: number;
  levelNumber: number;
}

const ROMAN_VALUES: Record<string, number> = {
  i: 1,
  v: 5,
  x: 10,
};

const WORD_ORDINALS: Record<string, number> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
  eighth: 8,
  ninth: 9,
  tenth: 10,
};

const EXPLICIT_ARABIC_RE =
  /\b(?:level|lvl|stage|tier|phase|part|pt|module|mod|unit|chapter|ch|section|sec|paper|set|series|round|step|grade|track|mock|practice|test|quiz|exam|assessment)\s*(?:no\.?\s*|#\s*|:\s*|-\s*)?(\d{1,3})\b/i;

const EXPLICIT_ROMAN_RE =
  /\b(?:level|lvl|stage|tier|phase|part|pt|module|mod|unit|chapter|ch|section|sec|paper|set|series|round|step|grade|track|mock|test|exam)\s*(?:no\.?\s*|#\s*|:\s*|-\s*)?(xx|xix|xviii|xvii|xvi|xv|xiv|xiii|xii|xi|x|ix|viii|vii|vi|v|iv|iii|ii|i)\b/i;

const NUMERIC_ORDINAL_RE = /\b(\d{1,3})(?:st|nd|rd|th)\b/i;

const WORD_ORDINAL_RE =
  /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\b/i;

const STANDALONE_NUMBER_RE = /\b(\d{1,2})\b/g;

const STANDARD_PREFIX_RE = /\b(?:ias|ifrs|isa|bas|bfrs|bsa|act)\s*$/i;
const UNIT_SUFFIX_RE = /^\s*(?:marks?|mcq|questions?|mins?|minutes?|%|percent|hours?|hrs?)\b/i;

const PRE_FINAL_RE = /\b(?:pre|semi)-?final\b/i;
const FINAL_RE = /\b(?:final|finals|capstone|comprehensive|summative)\b/i;
const MOCK_RE = /\b(?:mock|mocks|model\s+test|revision)\b/i;
const ADVANCED_RE =
  /\b(?:upper-?intermediate|advanced|higher-?level|senior|proficient|expert|mastery)\b/i;
const INTERMEDIATE_RE = /\b(?:intermediate|mid-?term|mid-?level)\b/i;
const INTRO_RE =
  /\b(?:introductory|intro|foundation|foundational|basic|basics|beginner|elementary|entry-?level|fundamental|fundamentals)\b/i;
const SAMPLE_RE = /\b(?:diagnostic|sample|starter|preliminary|pre-?test)\b/i;

function parseRomanNumeral(raw: string): number {
  const lower = raw.toLowerCase();
  let total = 0;
  for (let i = 0; i < lower.length; i += 1) {
    const current = ROMAN_VALUES[lower[i]] ?? 0;
    const next = ROMAN_VALUES[lower[i + 1]] ?? 0;
    if (current < next) {
      total -= current;
    } else {
      total += current;
    }
  }
  return total;
}

function extractLevelNumber(title: string): number {
  const arabicMatch = EXPLICIT_ARABIC_RE.exec(title);
  if (arabicMatch) {
    return Number(arabicMatch[1]);
  }

  const romanMatch = EXPLICIT_ROMAN_RE.exec(title);
  if (romanMatch) {
    return parseRomanNumeral(romanMatch[1]);
  }

  const ordinalMatch = NUMERIC_ORDINAL_RE.exec(title);
  if (ordinalMatch) {
    return Number(ordinalMatch[1]);
  }

  const wordOrdinalMatch = WORD_ORDINAL_RE.exec(title);
  if (wordOrdinalMatch) {
    return WORD_ORDINALS[wordOrdinalMatch[1].toLowerCase()] ?? Number.POSITIVE_INFINITY;
  }

  STANDALONE_NUMBER_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = STANDALONE_NUMBER_RE.exec(title)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const before = title.slice(Math.max(0, start - 10), start);
    const after = title.slice(end, Math.min(title.length, end + 15));
    if (STANDARD_PREFIX_RE.test(before)) continue;
    if (UNIT_SUFFIX_RE.test(after)) continue;
    return Number(match[1]);
  }

  return Number.POSITIVE_INFINITY;
}

function extractStageRank(title: string, hasLevelNumber: boolean): number {
  if (PRE_FINAL_RE.test(title)) return 60;
  if (FINAL_RE.test(title)) return 90;
  if (MOCK_RE.test(title)) return 60;
  if (ADVANCED_RE.test(title)) return 40;
  if (INTERMEDIATE_RE.test(title)) return 30;
  if (INTRO_RE.test(title)) return 10;
  if (SAMPLE_RE.test(title)) return 5;
  if (hasLevelNumber) return 20;
  return 0;
}

export function getExamSequenceKey(title: string): ExamSequenceKey {
  const normalized = title.trim();
  const levelNumber = extractLevelNumber(normalized);
  const hasLevelNumber = Number.isFinite(levelNumber);
  const stageRank = extractStageRank(normalized, hasLevelNumber);
  return { stageRank, levelNumber };
}

export function compareExamTitles(aTitle: string, bTitle: string): number {
  const aKey = getExamSequenceKey(aTitle);
  const bKey = getExamSequenceKey(bTitle);
  if (aKey.stageRank !== bKey.stageRank) {
    return bKey.stageRank - aKey.stageRank;
  }
  const aFinite = Number.isFinite(aKey.levelNumber);
  const bFinite = Number.isFinite(bKey.levelNumber);
  if (aFinite && bFinite && aKey.levelNumber !== bKey.levelNumber) {
    return bKey.levelNumber - aKey.levelNumber;
  }
  if (aFinite !== bFinite) {
    return aFinite ? -1 : 1;
  }
  return aTitle.localeCompare(bTitle, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function compareExamsBySubjectAndSequence(
  a: { subject?: string; title: string },
  b: { subject?: string; title: string },
): number {
  const aSubject = a.subject?.trim() ?? '';
  const bSubject = b.subject?.trim() ?? '';
  if (aSubject && !bSubject) return -1;
  if (!aSubject && bSubject) return 1;
  if (aSubject && bSubject) {
    const subjectCmp = aSubject.localeCompare(bSubject, undefined, {
      numeric: true,
      sensitivity: 'base',
    });
    if (subjectCmp !== 0) return subjectCmp;
  }
  return compareExamTitles(a.title, b.title);
}
