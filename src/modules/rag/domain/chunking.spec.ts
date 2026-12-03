import { splitIntoParagraphChunks } from './chunking.js';

describe('splitIntoParagraphChunks', () => {
  it('makes one chunk per paragraph, with stable ids and indexes', () => {
    const chunks = splitIntoParagraphChunks(
      'doc-1',
      'First paragraph.\n\nSecond\nparagraph.',
    );

    expect(chunks).toEqual([
      {
        id: 'doc-1:0',
        documentId: 'doc-1',
        index: 0,
        text: 'First paragraph.',
      },
      {
        id: 'doc-1:1',
        documentId: 'doc-1',
        index: 1,
        text: 'Second\nparagraph.',
      },
    ]);
  });

  it('ignores blank paragraphs, extra blank lines and Windows line endings', () => {
    const chunks = splitIntoParagraphChunks(
      'd',
      '\n\n  One  \r\n\r\n   \n\n\nTwo\n\n',
    );

    expect(chunks.map((c) => c.text)).toEqual(['One', 'Two']);
  });

  it('returns no chunks for empty text', () => {
    expect(splitIntoParagraphChunks('d', '   \n\n ')).toEqual([]);
  });
});
