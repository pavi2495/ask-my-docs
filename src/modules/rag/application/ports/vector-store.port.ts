import type { EmbeddedChunk, ScoredChunk } from '../../domain/chunk.js';

export const VECTOR_STORE_PORT = Symbol('VECTOR_STORE_PORT');

/** Stores embedded chunks and finds the ones closest to a query vector. */
export interface VectorStorePort {
  /** Inserts chunks, replacing any stored chunk with the same id. */
  upsert(chunks: EmbeddedChunk[]): Promise<void>;
  /** Returns at most `topK` chunks, most similar first. */
  search(embedding: number[], topK: number): Promise<ScoredChunk[]>;
}
