import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildGoogleSearchUrl,
  classifySelection,
  clearLookupCache,
  doesWikiTitleMatchTerm,
  extractInQuestionAcronym,
  isHoverStopWord,
  isWikipediaResultRelevant,
  lookupSelection,
} from './selectionLookup';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('selectionLookup', () => {
  beforeEach(() => {
    clearLookupCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('classifySelection', () => {
    it('returns null for empty or single-character text', () => {
      expect(classifySelection('')).toBeNull();
      expect(classifySelection('   ')).toBeNull();
      expect(classifySelection('a')).toBeNull();
      expect(classifySelection('  X ')).toBeNull();
    });

    it('classifies single words and strips edge punctuation', () => {
      expect(classifySelection('  “amortization.” ')).toEqual({
        rawText: '“amortization.”',
        cleanedText: 'amortization',
        kind: 'word',
      });
    });

    it('classifies 2 to 4 word phrases', () => {
      expect(classifySelection('going concern')).toEqual({
        rawText: 'going concern',
        cleanedText: 'going concern',
        kind: 'phrase',
      });
      expect(classifySelection('net present value method')).toEqual({
        rawText: 'net present value method',
        cleanedText: 'net present value method',
        kind: 'phrase',
      });
    });

    it('classifies 5+ word selections as sentence', () => {
      const text = 'Revenue is recognized when control transfers';
      expect(classifySelection(text)).toEqual({
        rawText: text,
        cleanedText: text,
        kind: 'sentence',
      });
    });

    it('classifies numbers or symbols as search-only', () => {
      expect(classifySelection('125,000')).toEqual({
        rawText: '125,000',
        cleanedText: '125,000',
        kind: 'search-only',
      });
      expect(classifySelection('$45.50')).toEqual({
        rawText: '$45.50',
        cleanedText: '$45.50',
        kind: 'search-only',
      });
    });
  });

  describe('extractInQuestionAcronym', () => {
    it('extracts parenthetical acronym expansions from question prose', () => {
      const q30 =
        'Under the Bangladesh Securities and Exchange Commission (BSEC) Corporate Governance Code, which two of the following statements regarding the Nomination and Remuneration Committee (NRC) are true? The Managing Director (MD) and Non-Executive Director (NED) must follow this.';

      expect(extractInQuestionAcronym(q30, 'NRC')).toBe(
        'Nomination and Remuneration Committee',
      );
      expect(extractInQuestionAcronym(q30, 'BSEC')).toBe(
        'Bangladesh Securities and Exchange Commission',
      );
      expect(extractInQuestionAcronym(q30, 'MD')).toBe('Managing Director');
      expect(extractInQuestionAcronym(q30, 'NED')).toBe('Non-Executive Director');
      expect(extractInQuestionAcronym(q30, 'XYZ')).toBeNull();
    });
  });

  describe('buildGoogleSearchUrl', () => {
    it('encodes whitespace-normalized query text', () => {
      expect(buildGoogleSearchUrl('  going\nconcern  principle ')).toBe(
        'https://www.google.com/search?q=going%20concern%20principle',
      );
    });

    it('prefers expandedTerm when provided and appends subject for bare acronyms', () => {
      expect(
        buildGoogleSearchUrl('NRC', {
          subject: 'Business, Technology & Finance',
          expandedTerm: 'Nomination and Remuneration Committee',
        }),
      ).toBe(
        'https://www.google.com/search?q=Nomination%20and%20Remuneration%20Committee',
      );

      expect(buildGoogleSearchUrl('FRC', { subject: 'Accounting' })).toBe(
        'https://www.google.com/search?q=FRC%20Accounting',
      );
    });

    it('caps query length at 300 characters', () => {
      const long = 'a'.repeat(400);
      const url = new URL(buildGoogleSearchUrl(long));
      expect(url.searchParams.get('q')?.length).toBe(300);
    });
  });

  describe('isWikipediaResultRelevant', () => {
    it('blocks mismatched/redirected or off-topic titles and accepts exact/spelling-variant matches', () => {
      expect(
        doesWikiTitleMatchTerm('Business administration', 'Professional bureaucracy'),
      ).toBe(false);
      expect(
        doesWikiTitleMatchTerm('Henry Mintzberg', 'Professional bureaucracy'),
      ).toBe(false);
      expect(doesWikiTitleMatchTerm('Going concern', 'going concern')).toBe(true);
      expect(doesWikiTitleMatchTerm('Amortization', 'amortisation')).toBe(true);
      expect(doesWikiTitleMatchTerm('Deferred tax', 'deferred taxes')).toBe(true);
      expect(
        doesWikiTitleMatchTerm('Vouching (financial auditing)', 'vouching'),
      ).toBe(true);

      expect(
        isWikipediaResultRelevant(
          {
            source: 'wikipedia',
            title: 'National Research Council',
            description: 'Canadian national research organization',
            extract:
              'The National Research Council Canada is the primary national agency of Canada.',
          },
          'NRC',
        ),
      ).toBe(false);

      expect(
        isWikipediaResultRelevant(
          {
            source: 'wikipedia',
            title: 'Front end and back end',
            description: 'Software engineering terms',
            extract:
              'In software engineering, front end and back end separate presentation and data access layers.',
          },
          'back end',
        ),
      ).toBe(true);
    });
  });

  describe('lookupSelection', () => {
    it('skips network calls for sentence and search-only selections', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');

      const sentence = classifySelection('This is a longer sentence for search')!;
      const numeric = classifySelection('98765')!;

      expect(await lookupSelection(sentence)).toEqual({
        source: 'none',
        reason: 'not-found',
      });
      expect(await lookupSelection(numeric)).toEqual({
        source: 'none',
        reason: 'not-found',
      });
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('prefers in-question acronym expansion and enriches with matching glossary prose', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      const contextText =
        'All members of the Nomination and Remuneration Committee (NRC) must be non-executive directors.';

      const result = await lookupSelection(classifySelection('NRC')!, {
        subject: 'Business, Technology & Finance',
        contextText,
      });

      expect(result.source).toBe('context');
      if (result.source === 'context') {
        expect(result.term).toBe('NRC');
        expect(result.fullForm).toBe('Nomination and Remuneration Committee');
        expect(result.definition).toContain('board sub-committee');
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('returns instant glossary hits for CA/ICAB acronyms with zero network calls', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');

      const erp = await lookupSelection(classifySelection('ERP')!, {
        subject: 'Information Technology',
      });
      expect(erp.source).toBe('glossary');
      if (erp.source === 'glossary') {
        expect(erp.term).toBe('ERP');
        expect(erp.fullForm).toBe('Enterprise Resource Planning');
      }

      const eai = await lookupSelection(classifySelection('EAI')!);
      expect(eai.source).toBe('glossary');

      const ifrs = await lookupSelection(classifySelection('IFRS')!);
      expect(ifrs.source).toBe('glossary');

      const nrv = await lookupSelection(classifySelection('NRV')!);
      expect(nrv.source).toBe('glossary');

      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('never calls Wikipedia for unknown bare acronyms and guards ABC by subject', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');

      const unknown = await lookupSelection(classifySelection('QZX')!, {
        subject: 'Business, Technology & Finance',
      });
      expect(unknown).toEqual({ source: 'none', reason: 'not-found' });

      const abcAccounting = await lookupSelection(classifySelection('ABC')!, {
        subject: 'Accounting',
      });
      expect(abcAccounting).toEqual({ source: 'none', reason: 'not-found' });

      const abcMi = await lookupSelection(classifySelection('ABC')!, {
        subject: 'Management Information',
      });
      expect(abcMi.source).toBe('glossary');

      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('skips filler words for hover lookup while preserving uppercase acronyms', () => {
      expect(isHoverStopWord('the')).toBe(true);
      expect(isHoverStopWord('and')).toBe(true);
      expect(isHoverStopWord('it')).toBe(true);
      expect(isHoverStopWord('IT')).toBe(false);
      expect(isHoverStopWord('ERP')).toBe(false);
      expect(isHoverStopWord('depreciation')).toBe(false);
    });

    it('parses dictionary response and caches subsequent lookups', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        jsonResponse([
          {
            word: 'accrual',
            phonetics: [
              { text: '/əˈkruː.əl/' },
              { audio: '//api.dictionaryapi.dev/media/pronunciations/en/accrual.mp3' },
            ],
            meanings: [
              {
                partOfSpeech: 'noun',
                definitions: [
                  {
                    definition: 'The accumulation or increase of something over time.',
                    example: 'The accrual of interest occurs monthly.',
                    synonyms: ['accumulation', 'buildup'],
                  },
                ],
                synonyms: ['increase', 'accumulation'],
              },
            ],
          },
        ]),
      );

      const sel = classifySelection('Accrual')!;
      const first = await lookupSelection(sel);
      expect(first).toEqual({
        source: 'dictionary',
        word: 'accrual',
        phonetic: '/əˈkruː.əl/',
        audioUrl: 'https://api.dictionaryapi.dev/media/pronunciations/en/accrual.mp3',
        meanings: [
          {
            partOfSpeech: 'noun',
            definitions: [
              {
                definition: 'The accumulation or increase of something over time.',
                example: 'The accrual of interest occurs monthly.',
              },
            ],
            synonyms: ['accumulation', 'buildup', 'increase'],
          },
        ],
      });

      const second = await lookupSelection(classifySelection('accrual')!);
      expect(second).toEqual(first);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it('falls back to Wikipedia when dictionary returns 404 for a non-acronym word', async () => {
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(new Response(null, { status: 404 }))
        .mockResolvedValueOnce(
          jsonResponse({
            type: 'standard',
            title: 'Amortization',
            description: 'Accounting term',
            extract:
              'Amortization is an accounting technique used to periodically lower the book value of a loan or intangible asset.',
            content_urls: {
              desktop: {
                page: 'https://en.wikipedia.org/wiki/Amortization',
              },
            },
          }),
        );

      const result = await lookupSelection(classifySelection('amortisation')!);
      expect(fetchSpy.mock.calls[0][0]).toBe(
        'https://api.dictionaryapi.dev/api/v2/entries/en/amortisation',
      );
      expect(fetchSpy.mock.calls[1][0]).toBe(
        'https://en.wikipedia.org/api/rest_v1/page/summary/amortisation',
      );
      expect(result.source).toBe('wikipedia');
    });

    it('never runs fuzzy Wikipedia search when summary misses or redirects to an unrelated title', async () => {
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          jsonResponse({
            type: 'standard',
            title: 'Business administration',
            description: 'Administration of a commercial enterprise',
            extract: 'Business administration is the administration of a commercial enterprise.',
          }),
        );

      const result = await lookupSelection(classifySelection('Professional bureaucracy')!, {
        subject: 'Business, Technology & Finance',
      });
      expect(result).toEqual({ source: 'none', reason: 'not-found' });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(String(fetchSpy.mock.calls[0][0])).not.toContain('list=search');
    });

    it('does not cache transient network errors', async () => {
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
        .mockResolvedValueOnce(
          jsonResponse({
            type: 'standard',
            title: 'Deferred tax',
            extract: 'A deferred tax liability arises from temporary differences.',
          }),
        );

      const sel = classifySelection('deferred tax')!;
      const first = await lookupSelection(sel);
      expect(first).toEqual({ source: 'none', reason: 'error' });

      const second = await lookupSelection(sel);
      expect(second.source).toBe('wikipedia');
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
  });
});
