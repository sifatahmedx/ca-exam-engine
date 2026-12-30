import { lookupGlossary } from '../data/caGlossary';

export type SelectionKind = 'word' | 'phrase' | 'sentence' | 'search-only';

export interface ClassifiedSelection {
  rawText: string;
  cleanedText: string;
  kind: SelectionKind;
}

export interface DictionaryDefinition {
  definition: string;
  example?: string;
}

export interface DictionaryMeaning {
  partOfSpeech: string;
  definitions: DictionaryDefinition[];
  synonyms: string[];
}

export interface ContextAcronymLookupResult {
  source: 'context';
  term: string;
  fullForm: string;
  definition?: string;
  category?: string;
}

export interface GlossaryLookupResult {
  source: 'glossary';
  term: string;
  fullForm?: string;
  category: string;
  definition: string;
}

export interface DictionaryLookupResult {
  source: 'dictionary';
  word: string;
  phonetic?: string;
  audioUrl?: string;
  meanings: DictionaryMeaning[];
}

export interface WikipediaLookupResult {
  source: 'wikipedia';
  title: string;
  description?: string;
  extract: string;
  articleUrl?: string;
}

export interface EmptyLookupResult {
  source: 'none';
  reason: 'not-found' | 'error';
}

export type LookupResult =
  | ContextAcronymLookupResult
  | GlossaryLookupResult
  | DictionaryLookupResult
  | WikipediaLookupResult
  | EmptyLookupResult;

const EDGE_PUNCTUATION_RE =
  /^[\s"'“”‘’()[\]{},.;:!?—–-]+|[\s"'“”‘’()[\]{},.;:!?—–-]+$/g;
const HAS_LATIN_LETTER_RE = /[a-zA-Z]/;
const ACRONYM_RE = /^[A-Z0-9]{2,8}$/;
const SYMBOL_ACRONYM_RE = /^[A-Z]{1,3}[&/][A-Z]{1,3}$/;
const STRICT_ALPHA_ACRONYM_RE = /^[A-Z]{2,8}$/;
const UPPERCASE_EMPHASIS_WORDS = new Set([
  'EXCEPT', 'VOID', 'THREE', 'FOUR', 'TRUE', 'FALSE', 'ONLY', 'NOT',
  'ALL', 'NONE', 'MOST', 'LEAST', 'FIRST', 'LAST', 'BOTH', 'EACH',
  'MUST', 'NEVER', 'ALWAYS', 'ONE', 'TWO', 'FIVE', 'SIX', 'TEN',
  'BEST', 'WORST', 'YES', 'NO', 'ANY', 'EVERY', 'EITHER', 'NEITHER',
  'BEFORE', 'AFTER', 'UNDER', 'OVER', 'WITHIN', 'WITHOUT', 'BELOW',
  'ABOVE', 'CORRECT', 'WRONG', 'INCORRECT', 'VALID', 'INVALID',
  'EXACT', 'TOTAL', 'LESS', 'MORE', 'THAN', 'FROM', 'INTO', 'UPON',
  'AND', 'OR', 'ARE', 'IS', 'BE', 'MAY', 'CAN', 'WILL', 'DOES', 'DID',
  'HAS', 'HAVE', 'WHEN', 'WHICH', 'WHAT', 'WHO', 'WHERE', 'WHY', 'HOW',
]);
const ACRONYM_CONNECTOR_WORDS = new Set([
  'of', 'and', 'the', 'for', 'in', 'on', 'to', 'a', 'an', 'by', 'at', 'with', '&',
]);
const OFF_TOPIC_WIKI_RE =
  /\b(film|album|song|band|singer|actor|actress|television|tv series|episode|novel|video game|footballer|cricketer|politician|municipality|village in|commune in|census-designated|river in|mountain in|species of|genus of|moth|beetle|asteroid|railway station|airport|football club|basketball|national research council)\b/i;

const TRUSTED_AUDIO_EXACT_HOSTS = new Set([
  'api.dictionaryapi.dev',
  'ssl.gstatic.com',
  'upload.wikimedia.org',
]);

const MAX_CACHE_ENTRIES = 150;
const LOOKUP_TIMEOUT_MS = 6000;
const MAX_WIKI_EXTRACT_CHARS = 280;
const MAX_GOOGLE_QUERY_CHARS = 300;

export function stripAcronymInflection(word: string): string {
  const normalized = word.trim().replace(/\u2019/g, "'");
  const possessiveMatch = /^([A-Z0-9]{2,8}(?:[&/][A-Z0-9]{1,4})?)(?:'s|s')$/.exec(
    normalized,
  );
  if (possessiveMatch) {
    return possessiveMatch[1];
  }
  const pluralMatch = /^([A-Z0-9]{2,8})s$/.exec(normalized);
  if (pluralMatch) {
    return pluralMatch[1];
  }
  return normalized;
}

export function isAcronymWord(word: string): boolean {
  const base = stripAcronymInflection(word);
  if (!base || UPPERCASE_EMPHASIS_WORDS.has(base)) {
    return false;
  }
  if (SYMBOL_ACRONYM_RE.test(base)) {
    return true;
  }
  return ACRONYM_RE.test(base) && /[A-Z]/.test(base);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchAcronymParts(
  parts: Array<{ letter: string; isConnector: boolean }>,
  acronym: string,
  pIdx: number,
  aIdx: number,
): boolean {
  if (aIdx === acronym.length && pIdx === parts.length) {
    return true;
  }
  if (pIdx >= parts.length) {
    return false;
  }

  const part = parts[pIdx];
  if (aIdx < acronym.length && part.letter === acronym[aIdx]) {
    if (matchAcronymParts(parts, acronym, pIdx + 1, aIdx + 1)) {
      return true;
    }
  }
  if (part.isConnector) {
    return matchAcronymParts(parts, acronym, pIdx + 1, aIdx);
  }
  return false;
}

export function extractInQuestionAcronym(
  contextText: string,
  term: string,
): string | null {
  const acronym = term.trim();
  if (!contextText || !STRICT_ALPHA_ACRONYM_RE.test(acronym)) {
    return null;
  }

  const pattern = new RegExp(`\\(\\s*${escapeRegExp(acronym)}\\s*\\)`, 'g');
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(contextText)) !== null) {
    const before = contextText.slice(0, match.index).trimEnd();
    if (!before) continue;

    // Limit candidate phrase to current clause
    const clauseParts = before.split(/[.,;:()—–\n]/);
    const clause = (clauseParts[clauseParts.length - 1] ?? '').trim();
    if (!clause) continue;

    const rawWords = clause.split(/\s+/).filter(Boolean);
    const maxWindow = Math.min(rawWords.length, acronym.length + 5);

    // Search shortest valid suffix ending immediately before "(ACRONYM)"
    for (let len = 1; len <= maxWindow; len += 1) {
      const slice = rawWords.slice(rawWords.length - len);
      const firstClean = slice[0].toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '');
      if (!firstClean || ACRONYM_CONNECTOR_WORDS.has(firstClean)) {
        continue;
      }

      const parts: Array<{ letter: string; isConnector: boolean }> = [];
      for (const word of slice) {
        const segments = word.split('-').filter(Boolean);
        for (const seg of segments) {
          const clean = seg.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
          if (!clean) continue;
          const lower = clean.toLowerCase();
          parts.push({
            letter: clean[0].toUpperCase(),
            isConnector: ACRONYM_CONNECTOR_WORDS.has(lower),
          });
        }
      }

      if (parts.length === 0) continue;
      if (parts[0].letter !== acronym[0]) continue;
      if (parts[parts.length - 1].letter !== acronym[acronym.length - 1]) continue;

      if (matchAcronymParts(parts, acronym, 0, 0)) {
        return slice.join(' ').replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
      }
    }
  }

  return null;
}

const TITLE_CONNECTOR_WORDS = new Set(['of', 'and', 'the', 'a', 'an', 'in', 'for', 'to']);

function normalizeWikiToken(token: string): string {
  return token
    .toLowerCase()
    .replace(/isation$/, 'ization')
    .replace(/ise$/, 'ize')
    .replace(/our$/, 'or')
    .replace(/re$/, 'er');
}

function toSignificantTokens(raw: string): string[] {
  return raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[-_'"“”‘’.,;:!?/\\]/g, ' ')
    .split(/\s+/)
    .map(normalizeWikiToken)
    .filter((tok) => tok.length > 0 && !TITLE_CONNECTOR_WORDS.has(tok));
}

function levenshteinAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;

  let i = 0;
  let j = 0;
  let edits = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) {
      i += 1;
    } else if (b.length > a.length) {
      j += 1;
    } else {
      i += 1;
      j += 1;
    }
  }
  if (i < a.length || j < b.length) {
    edits += 1;
  }
  return edits <= 1;
}

function wikiTokensMatch(termToken: string, titleToken: string): boolean {
  if (termToken === titleToken) return true;
  if (`${termToken}s` === titleToken || `${titleToken}s` === termToken) return true;
  if (`${termToken}es` === titleToken || `${titleToken}es` === termToken) return true;
  if (
    termToken.endsWith('ies') &&
    `${termToken.slice(0, -3)}y` === titleToken
  ) {
    return true;
  }
  if (
    titleToken.endsWith('ies') &&
    `${titleToken.slice(0, -3)}y` === termToken
  ) {
    return true;
  }
  if (termToken.length >= 6 && titleToken.length >= 6) {
    return levenshteinAtMostOne(termToken, titleToken);
  }
  return false;
}

export function doesWikiTitleMatchTerm(resolvedTitle: string, term: string): boolean {
  const termTokens = toSignificantTokens(term);
  const titleTokens = toSignificantTokens(resolvedTitle);
  if (termTokens.length === 0 || titleTokens.length === 0) {
    return false;
  }
  if (titleTokens.length > Math.max(termTokens.length + 2, termTokens.length * 2)) {
    return false;
  }
  return termTokens.every((tTok) =>
    titleTokens.some((rTok) => wikiTokensMatch(tTok, rTok)),
  );
}

export function isWikipediaResultRelevant(
  result: WikipediaLookupResult,
  term: string,
): boolean {
  const combinedMeta = `${result.title} ${result.description ?? ''} ${result.extract}`;
  if (OFF_TOPIC_WIKI_RE.test(combinedMeta)) {
    return false;
  }
  return doesWikiTitleMatchTerm(result.title, term);
}

const HOVER_STOP_WORDS = new Set([
  'an', 'as', 'at', 'be', 'by', 'do', 'he', 'if', 'in', 'is', 'it', 'me', 'my',
  'no', 'of', 'on', 'or', 'so', 'to', 'up', 'us', 'we',
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her',
  'was', 'one', 'our', 'out', 'has', 'his', 'how', 'its', 'may', 'new', 'now',
  'old', 'see', 'two', 'way', 'who', 'did', 'get', 'let', 'put', 'say', 'she',
  'too', 'use', 'with', 'that', 'this', 'from', 'they', 'will', 'would', 'there',
  'their', 'what', 'about', 'which', 'when', 'make', 'like', 'time', 'just',
  'know', 'take', 'into', 'year', 'your', 'good', 'some', 'could', 'them',
  'than', 'then', 'look', 'only', 'come', 'over', 'also', 'after', 'most',
  'very', 'been', 'have', 'were', 'each', 'more', 'such', 'does', 'must',
  'both', 'between', 'under', 'above', 'below', 'following', 'correct', 'wrong',
  'answer', 'answers', 'question', 'questions', 'option', 'options', 'marks',
  'mark', 'none', 'true', 'false', 'part', 'yes', 'per', 'via', 'etc', 'being',
  'other', 'should', 'where', 'while', 'these', 'those', 'because', 'within',
  'without', 'through', 'during', 'before', 'against', 'either', 'neither',
  'every', 'many', 'much', 'same', 'different', 'given', 'based', 'shown',
  'using', 'used', 'include', 'includes', 'including', 'called', 'known',
  'refers', 'means',
]);

export function isHoverStopWord(word: string): boolean {
  const trimmed = word.trim();
  if (trimmed.length < 2) return true;
  if (!HAS_LATIN_LETTER_RE.test(trimmed)) return true;
  // Never treat ALL-CAPS acronyms (e.g., IT, DR, CR, ERP, ISAs, R&D) as stop-words
  if (isAcronymWord(trimmed)) {
    return false;
  }
  return HOVER_STOP_WORDS.has(trimmed.toLowerCase());
}

const lookupCache = new Map<string, LookupResult>();

export function clearLookupCache(): void {
  lookupCache.clear();
}

export function classifySelection(rawText: string): ClassifiedSelection | null {
  const collapsed = rawText.replace(/\s+/g, ' ').trim();
  if (collapsed.length < 2) {
    return null;
  }

  const cleaned = collapsed.replace(EDGE_PUNCTUATION_RE, '').trim();
  if (cleaned.length < 2 || !HAS_LATIN_LETTER_RE.test(cleaned)) {
    return {
      rawText: collapsed,
      cleanedText: cleaned || collapsed,
      kind: 'search-only',
    };
  }

  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  let kind: SelectionKind = 'sentence';
  if (wordCount === 1) {
    kind = 'word';
  } else if (wordCount <= 4) {
    kind = 'phrase';
  }

  return {
    rawText: collapsed,
    cleanedText: cleaned,
    kind,
  };
}

export interface GoogleSearchUrlOptions {
  subject?: string;
  expandedTerm?: string;
}

export function buildGoogleSearchUrl(
  text: string,
  options?: GoogleSearchUrlOptions,
): string {
  const expanded = options?.expandedTerm?.replace(/\s+/g, ' ').trim();
  const base = text.replace(/\s+/g, ' ').trim();
  const cleaned = base.replace(EDGE_PUNCTUATION_RE, '').trim();

  let query = base;
  if (expanded) {
    query = expanded;
  } else if (isAcronymWord(cleaned) && options?.subject?.trim()) {
    query = `${cleaned} ${options.subject.trim()}`;
  }

  return `https://www.google.com/search?q=${encodeURIComponent(query.slice(0, MAX_GOOGLE_QUERY_CHARS))}`;
}

function setCachedResult(key: string, result: LookupResult): void {
  if (result.source === 'none' && result.reason === 'error') {
    return;
  }
  if (lookupCache.has(key)) {
    lookupCache.delete(key);
  } else if (lookupCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = lookupCache.keys().next().value;
    if (oldestKey !== undefined) {
      lookupCache.delete(oldestKey);
    }
  }
  lookupCache.set(key, result);
}

function isTrustedAudioHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (TRUSTED_AUDIO_EXACT_HOSTS.has(host)) {
    return true;
  }
  return host.endsWith('.dictionaryapi.dev') && host.length > '.dictionaryapi.dev'.length;
}

export function normalizeAudioUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  let candidate: string;
  if (trimmed.startsWith('//')) {
    candidate = `https:${trimmed}`;
  } else if (trimmed.startsWith('https://')) {
    candidate = trimmed;
  } else if (trimmed.startsWith('http://')) {
    candidate = `https://${trimmed.slice('http://'.length)}`;
  } else {
    return undefined;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return undefined;
    if (parsed.username || parsed.password) return undefined;
    if (!isTrustedAudioHost(parsed.hostname)) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function trimExtract(raw: string): string {
  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (normalized.length <= MAX_WIKI_EXTRACT_CHARS) {
    return normalized;
  }

  const slice = normalized.slice(0, MAX_WIKI_EXTRACT_CHARS);
  const lastSentenceEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? '),
  );
  if (lastSentenceEnd >= Math.floor(MAX_WIKI_EXTRACT_CHARS * 0.45)) {
    return slice.slice(0, lastSentenceEnd + 1).trim();
  }

  const lastSpace = slice.lastIndexOf(' ');
  const cutoff = lastSpace > 40 ? lastSpace : MAX_WIKI_EXTRACT_CHARS;
  return `${slice.slice(0, cutoff).trimEnd()}…`;
}

interface RawPhonetic {
  text?: unknown;
  audio?: unknown;
}

interface RawDefinition {
  definition?: unknown;
  example?: unknown;
  synonyms?: unknown;
}

interface RawMeaning {
  partOfSpeech?: unknown;
  definitions?: unknown;
  synonyms?: unknown;
}

interface RawDictionaryEntry {
  word?: unknown;
  phonetic?: unknown;
  phonetics?: unknown;
  meanings?: unknown;
}

async function fetchDictionary(
  word: string,
  signal: AbortSignal,
): Promise<{ result: DictionaryLookupResult | null; errored: boolean }> {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`;

  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (err) {
    if (signal.aborted) {
      throw err;
    }
    return { result: null, errored: true };
  }

  if (response.status === 404) {
    return { result: null, errored: false };
  }
  if (!response.ok) {
    return { result: null, errored: true };
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    return { result: null, errored: true };
  }

  if (!Array.isArray(data) || data.length === 0) {
    return { result: null, errored: false };
  }

  const entries = data as RawDictionaryEntry[];
  const firstEntry = entries[0];
  const displayWord =
    typeof firstEntry?.word === 'string' && firstEntry.word.trim()
      ? firstEntry.word.trim()
      : word;

  let phonetic: string | undefined;
  let audioUrl: string | undefined;
  for (const entry of entries) {
    if (!phonetic && typeof entry.phonetic === 'string' && entry.phonetic.trim()) {
      phonetic = entry.phonetic.trim();
    }
    if (Array.isArray(entry.phonetics)) {
      for (const p of entry.phonetics as RawPhonetic[]) {
        if (!phonetic && typeof p?.text === 'string' && p.text.trim()) {
          phonetic = p.text.trim();
        }
        if (!audioUrl) {
          audioUrl = normalizeAudioUrl(p?.audio);
        }
      }
    }
    if (phonetic && audioUrl) break;
  }

  const meaningsByPos = new Map<
    string,
    { definitions: DictionaryDefinition[]; synonyms: string[]; synSet: Set<string> }
  >();

  for (const entry of entries) {
    if (!Array.isArray(entry.meanings)) continue;
    for (const rawMeaning of entry.meanings as RawMeaning[]) {
      const partOfSpeech =
        typeof rawMeaning?.partOfSpeech === 'string' && rawMeaning.partOfSpeech.trim()
          ? rawMeaning.partOfSpeech.trim()
          : 'term';

      let bucket = meaningsByPos.get(partOfSpeech);
      if (!bucket) {
        if (meaningsByPos.size >= 3) continue;
        bucket = { definitions: [], synonyms: [], synSet: new Set() };
        meaningsByPos.set(partOfSpeech, bucket);
      }

      if (Array.isArray(rawMeaning.definitions)) {
        for (const rawDef of rawMeaning.definitions as RawDefinition[]) {
          if (bucket.definitions.length >= 2) break;
          if (typeof rawDef?.definition !== 'string' || !rawDef.definition.trim()) {
            continue;
          }
          const defText = rawDef.definition.trim();
          if (bucket.definitions.some((d) => d.definition === defText)) continue;
          const example =
            typeof rawDef.example === 'string' && rawDef.example.trim()
              ? rawDef.example.trim()
              : undefined;
          bucket.definitions.push({
            definition: defText,
            ...(example ? { example } : {}),
          });

          if (Array.isArray(rawDef.synonyms)) {
            for (const syn of rawDef.synonyms) {
              if (bucket.synonyms.length >= 6) break;
              if (typeof syn === 'string') {
                const trimmedSyn = syn.trim();
                const lower = trimmedSyn.toLowerCase();
                if (trimmedSyn && !bucket.synSet.has(lower)) {
                  bucket.synSet.add(lower);
                  bucket.synonyms.push(trimmedSyn);
                }
              }
            }
          }
        }
      }

      if (Array.isArray(rawMeaning.synonyms)) {
        for (const syn of rawMeaning.synonyms) {
          if (bucket.synonyms.length >= 6) break;
          if (typeof syn === 'string') {
            const trimmedSyn = syn.trim();
            const lower = trimmedSyn.toLowerCase();
            if (trimmedSyn && !bucket.synSet.has(lower)) {
              bucket.synSet.add(lower);
              bucket.synonyms.push(trimmedSyn);
            }
          }
        }
      }
    }
  }

  const meanings: DictionaryMeaning[] = [];
  for (const [partOfSpeech, bucket] of meaningsByPos.entries()) {
    if (bucket.definitions.length === 0) continue;
    meanings.push({
      partOfSpeech,
      definitions: bucket.definitions,
      synonyms: bucket.synonyms,
    });
  }

  if (meanings.length === 0) {
    return { result: null, errored: false };
  }

  return {
    result: {
      source: 'dictionary',
      word: displayWord,
      ...(phonetic ? { phonetic } : {}),
      ...(audioUrl ? { audioUrl } : {}),
      meanings,
    },
    errored: false,
  };
}

interface RawWikipediaSummary {
  type?: unknown;
  title?: unknown;
  description?: unknown;
  extract?: unknown;
  content_urls?: {
    desktop?: {
      page?: unknown;
    };
  };
}

async function fetchWikipediaSummaryBySlug(
  slug: string,
  term: string,
  signal: AbortSignal,
): Promise<{
  result: WikipediaLookupResult | null;
  errored: boolean;
  notFound: boolean;
}> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`;

  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (err) {
    if (signal.aborted) {
      throw err;
    }
    return { result: null, errored: true, notFound: false };
  }

  if (response.status === 404) {
    return { result: null, errored: false, notFound: true };
  }
  if (!response.ok) {
    return { result: null, errored: true, notFound: false };
  }

  let data: RawWikipediaSummary;
  try {
    data = (await response.json()) as RawWikipediaSummary;
  } catch {
    return { result: null, errored: true, notFound: false };
  }

  if (data.type === 'disambiguation') {
    return { result: null, errored: false, notFound: false };
  }

  const rawExtract = typeof data.extract === 'string' ? data.extract.trim() : '';
  if (!rawExtract) {
    return { result: null, errored: false, notFound: false };
  }

  const resolvedTitle =
    typeof data.title === 'string' && data.title.trim() ? data.title.trim() : term;
  const description =
    typeof data.description === 'string' && data.description.trim()
      ? data.description.trim()
      : undefined;
  const rawPage = data.content_urls?.desktop?.page;
  const articleUrl =
    typeof rawPage === 'string' && rawPage.startsWith('https://')
      ? rawPage
      : undefined;

  return {
    result: {
      source: 'wikipedia',
      title: resolvedTitle,
      ...(description ? { description } : {}),
      extract: trimExtract(rawExtract),
      ...(articleUrl ? { articleUrl } : {}),
    },
    errored: false,
    notFound: false,
  };
}

async function fetchWikipediaSummary(
  term: string,
  signal: AbortSignal,
): Promise<{ result: WikipediaLookupResult | null; errored: boolean }> {
  const originalSlug = term.trim().replace(/\s+/g, '_');
  const lowerSlug = originalSlug.toLowerCase();

  const primary = await fetchWikipediaSummaryBySlug(originalSlug, term, signal);
  if (primary.result || primary.errored) {
    return { result: primary.result, errored: primary.errored };
  }

  // Wikipedia page titles are case-insensitive only on the first letter;
  // fall back to lowercased slug when uppercase letters appear after index 0.
  if (primary.notFound && originalSlug.slice(1) !== lowerSlug.slice(1)) {
    const fallback = await fetchWikipediaSummaryBySlug(lowerSlug, term, signal);
    return { result: fallback.result, errored: fallback.errored };
  }

  return { result: null, errored: false };
}

function createLinkedController(callerSignal?: AbortSignal): {
  controller: AbortController;
  cleanup: () => void;
  didTimeout: () => boolean;
} {
  const controller = new AbortController();
  let timedOut = false;

  const timerId = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, LOOKUP_TIMEOUT_MS);

  const onCallerAbort = () => {
    controller.abort();
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  return {
    controller,
    cleanup: () => {
      globalThis.clearTimeout(timerId);
      if (callerSignal) {
        callerSignal.removeEventListener('abort', onCallerAbort);
      }
    },
    didTimeout: () => timedOut,
  };
}

export interface LookupOptions {
  signal?: AbortSignal;
  subject?: string;
  contextText?: string;
}

export async function lookupSelection(
  selection: ClassifiedSelection,
  options?: LookupOptions | AbortSignal,
): Promise<LookupResult> {
  if (selection.kind === 'sentence' || selection.kind === 'search-only') {
    return { source: 'none', reason: 'not-found' };
  }

  const signal =
    options && 'aborted' in options ? (options as AbortSignal) : options?.signal;
  const subject =
    options && !('aborted' in options) ? options.subject : undefined;
  const contextText =
    options && !('aborted' in options) ? options.contextText : undefined;

  const isAcronym = selection.kind === 'word' && isAcronymWord(selection.cleanedText);
  const acronymBase = isAcronym
    ? stripAcronymInflection(selection.cleanedText)
    : selection.cleanedText;

  // Layer 1: In-question parenthetical acronym detection (0ms local)
  if (isAcronym && contextText) {
    const extracted = extractInQuestionAcronym(contextText, acronymBase);
    if (extracted) {
      const glossaryCandidate = lookupGlossary(acronymBase, subject);
      const glossaryMatches =
        glossaryCandidate?.fullForm &&
        glossaryCandidate.fullForm.toLowerCase() === extracted.toLowerCase();
      return {
        source: 'context',
        term: acronymBase,
        fullForm: extracted,
        ...(glossaryMatches
          ? {
              definition: glossaryCandidate.definition,
              category: glossaryCandidate.category,
            }
          : {}),
      };
    }
  }

  // Layer 2: Instant 0ms CA/ICAB glossary hit
  const glossaryHit = lookupGlossary(selection.cleanedText, subject);
  if (glossaryHit) {
    return {
      source: 'glossary',
      term: glossaryHit.term,
      ...(glossaryHit.fullForm ? { fullForm: glossaryHit.fullForm } : {}),
      category: glossaryHit.category,
      definition: glossaryHit.definition,
    };
  }

  // Layer 3a: NEVER let Dictionary/Wikipedia blindly guess unknown bare ALL-CAPS acronyms
  if (isAcronym) {
    return { source: 'none', reason: 'not-found' };
  }

  const cacheKey = `${selection.kind}:${selection.cleanedText.toLowerCase()}:${(subject ?? '').toLowerCase()}`;
  const cached = lookupCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const { controller, cleanup, didTimeout } = createLinkedController(signal);
  try {
    if (selection.kind === 'word') {
      const dictAttempt = await fetchDictionary(selection.cleanedText, controller.signal);
      if (dictAttempt.result) {
        setCachedResult(cacheKey, dictAttempt.result);
        return dictAttempt.result;
      }

      const wikiAttempt = await fetchWikipediaSummary(
        selection.cleanedText,
        controller.signal,
      );
      if (
        wikiAttempt.result &&
        isWikipediaResultRelevant(wikiAttempt.result, selection.cleanedText)
      ) {
        setCachedResult(cacheKey, wikiAttempt.result);
        return wikiAttempt.result;
      }

      const result: EmptyLookupResult = {
        source: 'none',
        reason: dictAttempt.errored || wikiAttempt.errored ? 'error' : 'not-found',
      };
      setCachedResult(cacheKey, result);
      return result;
    }

    // phrase (2–4 words): exact-title Wikipedia summary ONLY (no fuzzy search)
    const wikiAttempt = await fetchWikipediaSummary(
      selection.cleanedText,
      controller.signal,
    );
    if (
      wikiAttempt.result &&
      isWikipediaResultRelevant(wikiAttempt.result, selection.cleanedText)
    ) {
      setCachedResult(cacheKey, wikiAttempt.result);
      return wikiAttempt.result;
    }

    const result: EmptyLookupResult = {
      source: 'none',
      reason: wikiAttempt.errored ? 'error' : 'not-found',
    };
    setCachedResult(cacheKey, result);
    return result;
  } catch (err) {
    if (didTimeout()) {
      return { source: 'none', reason: 'error' };
    }
    throw err;
  } finally {
    cleanup();
  }
}
