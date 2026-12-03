import type { EmbeddedChunk } from '../../domain/chunk.js';
import {
  cosineSimilarity,
  InMemoryVectorStoreAdapter,
} from './in-memory-vector-store.adapter.js';

const chunk = (id: string, embedding: number[], text = id): EmbeddedChunk => ({
  id,
  documentId: 'doc',
  index: 0,
  text,
  embedding,
});

describe('InMemoryVectorStoreAdapter', () => {
  it('returns the topK chunks, most similar first, without their embeddings', async () => {
    const store = new InMemoryVectorStoreAdapter();
    await store.upsert([
      chunk('far', [0, 1]),
      chunk('near', [1, 0.1]),
      chunk('exact', [1, 0]),
    ]);

    const results = await store.search([1, 0], 2);

    expect(results.map((r) => r.chunk.id)).toEqual(['exact', 'near']);
    expect(results[0].score).toBeCloseTo(1);
    expect(results[0].chunk).not.toHaveProperty('embedding');
  });

  it('replaces a chunk upserted again with the same id', async () => {
    const store = new InMemoryVectorStoreAdapter();
    await store.upsert([chunk('a', [1, 0], 'old')]);
    await store.upsert([chunk('a', [1, 0], 'new')]);

    const results = await store.search([1, 0], 5);

    expect(results.map((r) => r.chunk.text)).toEqual(['new']);
  });

  it('returns nothing when empty', async () => {
    expect(await new InMemoryVectorStoreAdapter().search([1, 0], 5)).toEqual(
      [],
    );
  });
});

describe('cosineSimilarity', () => {
  it('is 1 for the same direction, 0 for orthogonal vectors and for a zero vector', () => {
    expect(cosineSimilarity([2, 0], [5, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });

  it('rejects vectors of different sizes', () => {
    expect(() => cosineSimilarity([1], [1, 0])).toThrow(/dimensions differ/);
  });
});
