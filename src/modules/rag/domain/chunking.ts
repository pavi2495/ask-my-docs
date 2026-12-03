import type { Chunk } from './chunk.js';

/**
 * Splits a document into one chunk per paragraph (text separated by a blank line).
 * Whitespace-only paragraphs are dropped. Week 2 replaces this with size-aware chunking.
 */
export function splitIntoParagraphChunks(
  documentId: string,
  text: string,
): Chunk[] {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
    .map((paragraph, index) => ({
      id: `${documentId}:${index}`,
      documentId,
      index,
      text: paragraph,
    }));
}
