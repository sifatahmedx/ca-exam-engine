import { describe, expect, it } from 'vitest';
import { parseInlineMarkup } from './markup';

describe('parseInlineMarkup', () => {
  it('returns plain text token for plain input and empty array for empty string', () => {
    expect(parseInlineMarkup('')).toEqual([]);
    expect(parseInlineMarkup('Hello ICAB Exam Engine')).toEqual([
      { type: 'text', value: 'Hello ICAB Exam Engine' },
    ]);
  });

  it('parses __underline__, **bold**, and *italic* into structured tokens', () => {
    const tokens = parseInlineMarkup(
      'Identify the __underlined__ word, **bold** emphasis, and *italic* note.',
    );
    expect(tokens).toEqual([
      { type: 'text', value: 'Identify the ' },
      { type: 'underline', children: [{ type: 'text', value: 'underlined' }] },
      { type: 'text', value: ' word, ' },
      { type: 'bold', children: [{ type: 'text', value: 'bold' }] },
      { type: 'text', value: ' emphasis, and ' },
      { type: 'italic', children: [{ type: 'text', value: 'italic' }] },
      { type: 'text', value: ' note.' },
    ]);
  });

  it('handles newlines (both LF and CRLF) as newline tokens', () => {
    const tokens = parseInlineMarkup('Line 1\nLine 2\r\n\r\nLine 4');
    expect(tokens).toEqual([
      { type: 'text', value: 'Line 1' },
      { type: 'newline' },
      { type: 'text', value: 'Line 2' },
      { type: 'newline' },
      { type: 'newline' },
      { type: 'text', value: 'Line 4' },
    ]);
  });

  it('handles nested emphasis such as bold underline', () => {
    const tokens = parseInlineMarkup('He was **__utterly__** amazed.');
    expect(tokens).toEqual([
      { type: 'text', value: 'He was ' },
      {
        type: 'bold',
        children: [
          { type: 'underline', children: [{ type: 'text', value: 'utterly' }] },
        ],
      },
      { type: 'text', value: ' amazed.' },
    ]);
  });

  it('preserves Bangla Unicode characters cleanly inside all markup styles', () => {
    const tokens = parseInlineMarkup(
      'বাক্যে __অপরাজেয় বাংলা__ এবং **রবীন্দ্রনাথ** ও *নজরুল*।',
    );
    expect(tokens).toEqual([
      { type: 'text', value: 'বাক্যে ' },
      { type: 'underline', children: [{ type: 'text', value: 'অপরাজেয় বাংলা' }] },
      { type: 'text', value: ' এবং ' },
      { type: 'bold', children: [{ type: 'text', value: 'রবীন্দ্রনাথ' }] },
      { type: 'text', value: ' ও ' },
      { type: 'italic', children: [{ type: 'text', value: 'নজরুল' }] },
      { type: 'text', value: '।' },
    ]);
  });

  it('leaves unmatched or empty delimiters as literal text', () => {
    expect(parseInlineMarkup('5 * 3 = 15')).toEqual([
      { type: 'text', value: '5 * 3 = 15' },
    ]);
    expect(parseInlineMarkup('unclosed **bold and __underline')).toEqual([
      { type: 'text', value: 'unclosed **bold and __underline' },
    ]);
    expect(parseInlineMarkup('empty ____ and **** pairs')).toEqual([
      { type: 'text', value: 'empty ____ and **** pairs' },
    ]);
  });

  it('treats fill-in-the-blank underscore runs (3+ underscores) as literal text even when multiple appear on one line', () => {
    expect(
      parseInlineMarkup('Neither ______ nor ______ attended the lecture.'),
    ).toEqual([
      { type: 'text', value: 'Neither ______ nor ______ attended the lecture.' },
    ]);
    expect(
      parseInlineMarkup('Identify __vital__ and fill ______ or _____ below.'),
    ).toEqual([
      { type: 'text', value: 'Identify ' },
      { type: 'underline', children: [{ type: 'text', value: 'vital' }] },
      { type: 'text', value: ' and fill ______ or _____ below.' },
    ]);
  });

  it('keeps raw HTML tags as literal text for XSS safety', () => {
    const raw = '<script>alert("xss")</script> <u>not html</u>';
    expect(parseInlineMarkup(raw)).toEqual([{ type: 'text', value: raw }]);
  });

  it('parses ***bold-italic*** and mixed bold/italic nesting cleanly', () => {
    expect(parseInlineMarkup('Apply ***prudent*** judgment.')).toEqual([
      { type: 'text', value: 'Apply ' },
      {
        type: 'bold',
        children: [{ type: 'italic', children: [{ type: 'text', value: 'prudent' }] }],
      },
      { type: 'text', value: ' judgment.' },
    ]);

    expect(parseInlineMarkup('Use **bold *and italic*** text.')).toEqual([
      { type: 'text', value: 'Use ' },
      {
        type: 'bold',
        children: [
          { type: 'text', value: 'bold ' },
          { type: 'italic', children: [{ type: 'text', value: 'and italic' }] },
        ],
      },
      { type: 'text', value: ' text.' },
    ]);

    expect(parseInlineMarkup('Use ***italic* then bold** text.')).toEqual([
      { type: 'text', value: 'Use ' },
      {
        type: 'bold',
        children: [
          { type: 'italic', children: [{ type: 'text', value: 'italic' }] },
          { type: 'text', value: ' then bold' },
        ],
      },
      { type: 'text', value: ' text.' },
    ]);

    expect(parseInlineMarkup('Unclosed ***triple stays literal')).toEqual([
      { type: 'text', value: 'Unclosed ***triple stays literal' },
    ]);
  });
});
