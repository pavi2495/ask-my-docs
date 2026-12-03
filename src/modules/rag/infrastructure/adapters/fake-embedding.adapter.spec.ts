import { FakeEmbeddingAdapter } from './fake-embedding.adapter.js';
import { cosineSimilarity } from './in-memory-vector-store.adapter.js';

describe('FakeEmbeddingAdapter', () => {
  const adapter = new FakeEmbeddingAdapter(64);

  it('returns one unit-length vector of the configured size per text', async () => {
    const vectors = await adapter.embed(['hello world', 'another text']);

    expect(vectors).toHaveLength(2);
    for (const vector of vectors) {
      expect(vector).toHaveLength(64);
      expect(Math.hypot(...vector)).toBeCloseTo(1);
    }
  });

  it('is deterministic and ignores case and punctuation', async () => {
    const [a, b] = await adapter.embed(['Refund policy!', 'refund POLICY']);

    expect(a).toEqual(b);
  });

  it('scores texts that share words above texts that do not', async () => {
    const [question, related, unrelated] = await adapter.embed([
      'what is the refund policy',
      'our refund policy lasts 30 days',
      'shipping takes a week',
    ]);

    expect(cosineSimilarity(question, related)).toBeGreaterThan(
      cosineSimilarity(question, unrelated),
    );
  });

  it('returns a zero vector for text without words', async () => {
    const [vector] = await adapter.embed(['  ...  ']);

    expect(vector.every((value) => value === 0)).toBe(true);
  });
});
