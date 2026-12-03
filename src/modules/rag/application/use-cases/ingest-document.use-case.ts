import { randomUUID } from 'node:crypto';
import { splitIntoParagraphChunks } from '../../domain/chunking.js';
import type { EmbeddingPort } from '../ports/embedding.port.js';
import type { VectorStorePort } from '../ports/vector-store.port.js';

export interface IngestDocumentCommand {
  text: string;
  /** Re-using an id overwrites that document's chunks with the same index. Generated when omitted. */
  documentId?: string;
}

export interface IngestDocumentResult {
  documentId: string;
  chunkCount: number;
}

/** Splits a document into paragraph chunks, embeds them and stores them for retrieval. */
export class IngestDocumentUseCase {
  constructor(
    private readonly embeddings: EmbeddingPort,
    private readonly vectorStore: VectorStorePort,
  ) {}

  async execute(command: IngestDocumentCommand): Promise<IngestDocumentResult> {
    const documentId = command.documentId ?? randomUUID();
    const chunks = splitIntoParagraphChunks(documentId, command.text);
    if (chunks.length === 0) {
      return { documentId, chunkCount: 0 };
    }

    const vectors = await this.embeddings.embed(
      chunks.map((chunk) => chunk.text),
    );
    await this.vectorStore.upsert(
      chunks.map((chunk, i) => ({ ...chunk, embedding: vectors[i] })),
    );
    return { documentId, chunkCount: chunks.length };
  }
}
