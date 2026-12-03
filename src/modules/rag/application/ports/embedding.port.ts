export const EMBEDDING_PORT = Symbol('EMBEDDING_PORT');

/** Turns texts into vectors; similar meaning should give nearby vectors. */
export interface EmbeddingPort {
  /** Returns one vector per input text, in the same order. */
  embed(texts: string[]): Promise<number[][]>;
}
