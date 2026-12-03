import type { ScoredChunk } from '../../domain/chunk.js';
import type { EmbeddingPort } from '../ports/embedding.port.js';
import type { LlmPort } from '../ports/llm.port.js';
import type { VectorStorePort } from '../ports/vector-store.port.js';

export const NO_ANSWER_MESSAGE =
  "I don't have enough information in the documents to answer that.";

export const ANSWER_SYSTEM_PROMPT = [
  'You answer questions about the user’s documents.',
  'Use only the information inside the <context> tags. Do not use outside knowledge.',
  `If the context does not contain the answer, reply exactly: "${NO_ANSWER_MESSAGE}"`,
  'Be concise. Plain text, no Markdown headings.',
].join('\n');

export interface AskQuestionOptions {
  /** How many chunks to retrieve. */
  topK: number;
  /** Chunks scoring at or below this are treated as not found. */
  minScore: number;
}

const DEFAULT_OPTIONS: AskQuestionOptions = { topK: 5, minScore: 0 };

/**
 * Retrieval-augmented answer: embed the question, retrieve the closest chunks, and
 * stream an LLM answer grounded in them. Without relevant chunks, the LLM is not called.
 */
export class AskQuestionUseCase {
  private readonly options: AskQuestionOptions;

  constructor(
    private readonly embeddings: EmbeddingPort,
    private readonly vectorStore: VectorStorePort,
    private readonly llm: LlmPort,
    options: Partial<AskQuestionOptions> = {},
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  async *execute(question: string): AsyncIterable<string> {
    const [queryVector] = await this.embeddings.embed([question]);
    const results = await this.vectorStore.search(
      queryVector,
      this.options.topK,
    );
    const relevant = results.filter((r) => r.score > this.options.minScore);

    if (relevant.length === 0) {
      yield NO_ANSWER_MESSAGE;
      return;
    }

    yield* this.llm.stream({
      system: ANSWER_SYSTEM_PROMPT,
      prompt: buildPrompt(question, relevant),
    });
  }
}

/** Context first, question last: models follow the question better when it comes after the material. */
export function buildPrompt(question: string, chunks: ScoredChunk[]): string {
  const context = chunks
    .map(
      ({ chunk }, i) =>
        `[${i + 1}] (document ${chunk.documentId}, part ${chunk.index + 1})\n${chunk.text}`,
    )
    .join('\n\n');
  return `<context>\n${context}\n</context>\n\nQuestion: ${question}`;
}
