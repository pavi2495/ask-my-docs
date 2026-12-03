import type { EmbeddedChunk, ScoredChunk } from '../../domain/chunk.js';
import type { VectorStorePort } from '../../application/ports/vector-store.port.js';

/**
 * Keeps chunks in a Map and scores every one by cosine similarity on each search.
 * O(n) per query and lost on restart: fine for development and tests; Week 2 adds pgvector.
 */
export class InMemoryVectorStoreAdapter implements VectorStorePort {
  private readonly chunks = new Map<string, EmbeddedChunk>();

  async upsert(chunks: EmbeddedChunk[]): Promise<void> {
    for (const chunk of chunks) {
      this.chunks.set(chunk.id, chunk);
    }
  }

  async search(embedding: number[], topK: number): Promise<ScoredChunk[]> {
    return [...this.chunks.values()]
      .map(({ embedding: stored, ...chunk }) => ({
        chunk,
        score: cosineSimilarity(embedding, stored),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}

/** Cosine of the angle between two vectors: 1 = same direction, 0 = unrelated. 0 if either is all zeros. */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Vector dimensions differ: ${a.length} vs ${b.length}`);
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return normA === 0 || normB === 0 ? 0 : dot / Math.sqrt(normA * normB);
}
