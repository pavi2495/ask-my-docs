import type { EmbeddingPort } from '../../application/ports/embedding.port.js';

/**
 * Deterministic, NOT semantic: each word is hashed into one of `dimensions` buckets
 * (the "hashing trick"), and the bag-of-words vector is normalised to length 1.
 * Texts that share words get similar vectors; synonyms do not. Good enough to test
 * retrieval end to end without a model; Week 2 adds a real embedding adapter.
 * Unrelated words can still share a bucket (a hash collision), which gives a small
 * false score; 1024 buckets keep that rare for short texts.
 */
export class FakeEmbeddingAdapter implements EmbeddingPort {
  constructor(private readonly dimensions = 1024) {}

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => this.embedOne(text));
  }

  private embedOne(text: string): number[] {
    const vector: number[] = Array.from({ length: this.dimensions }, () => 0);
    for (const word of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
      vector[fnv1a(word) % this.dimensions] += 1;
    }
    const length = Math.hypot(...vector);
    return length === 0 ? vector : vector.map((value) => value / length);
  }
}

/** 32-bit FNV-1a: a tiny, well-spread string hash. */
function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
