import { Module } from '@nestjs/common';
import {
  EMBEDDING_PORT,
  type EmbeddingPort,
} from './application/ports/embedding.port.js';
import { LLM_PORT, type LlmPort } from './application/ports/llm.port.js';
import {
  VECTOR_STORE_PORT,
  type VectorStorePort,
} from './application/ports/vector-store.port.js';
import { AskQuestionUseCase } from './application/use-cases/ask-question.use-case.js';
import { IngestDocumentUseCase } from './application/use-cases/ingest-document.use-case.js';
import { FakeEmbeddingAdapter } from './infrastructure/adapters/fake-embedding.adapter.js';
import { InMemoryVectorStoreAdapter } from './infrastructure/adapters/in-memory-vector-store.adapter.js';
import { ChatController } from './infrastructure/http/chat.controller.js';
import { createLlmAdapter } from './infrastructure/llm-provider.js';

/**
 * Composition root of the RAG feature: the only place that knows which adapter backs each port.
 * Use cases stay framework-free; factories build them from the injected ports.
 * Providers are singletons, so ingest and ask share the same vector store.
 */
@Module({
  controllers: [ChatController],
  providers: [
    { provide: EMBEDDING_PORT, useFactory: () => new FakeEmbeddingAdapter() },
    {
      provide: VECTOR_STORE_PORT,
      useFactory: () => new InMemoryVectorStoreAdapter(),
    },
    {
      provide: LLM_PORT,
      useFactory: () => createLlmAdapter(process.env.LLM_PROVIDER || undefined),
    },
    {
      provide: IngestDocumentUseCase,
      useFactory: (embeddings: EmbeddingPort, store: VectorStorePort) =>
        new IngestDocumentUseCase(embeddings, store),
      inject: [EMBEDDING_PORT, VECTOR_STORE_PORT],
    },
    {
      provide: AskQuestionUseCase,
      useFactory: (
        embeddings: EmbeddingPort,
        store: VectorStorePort,
        llm: LlmPort,
      ) => new AskQuestionUseCase(embeddings, store, llm),
      inject: [EMBEDDING_PORT, VECTOR_STORE_PORT, LLM_PORT],
    },
  ],
})
export class RagModule {}
