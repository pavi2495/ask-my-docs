/** A piece of a document small enough to retrieve and hand to the LLM as context. */
export interface Chunk {
  /** Stable id: `${documentId}:${index}`, so re-ingesting a document overwrites its chunks. */
  id: string;
  documentId: string;
  /** Position of the chunk inside its document, starting at 0. */
  index: number;
  text: string;
}

/** A chunk together with its embedding vector, ready to be stored. */
export interface EmbeddedChunk extends Chunk {
  embedding: number[];
}

/** A chunk returned by a similarity search, with its score (higher is more similar). */
export interface ScoredChunk {
  chunk: Chunk;
  score: number;
}
