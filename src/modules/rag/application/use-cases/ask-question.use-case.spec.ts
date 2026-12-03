import { FakeEmbeddingAdapter } from '../../infrastructure/adapters/fake-embedding.adapter.js';
import { InMemoryVectorStoreAdapter } from '../../infrastructure/adapters/in-memory-vector-store.adapter.js';
import {
  MOCK_LLM_ANSWER,
  MockLlmAdapter,
} from '../../infrastructure/adapters/mock-llm.adapter.js';
import {
  AskQuestionUseCase,
  NO_ANSWER_MESSAGE,
} from './ask-question.use-case.js';
import { IngestDocumentUseCase } from './ingest-document.use-case.js';

async function collect(stream: AsyncIterable<string>): Promise<string> {
  let text = '';
  for await (const fragment of stream) text += fragment;
  return text;
}

describe('AskQuestionUseCase', () => {
  let embeddings: FakeEmbeddingAdapter;
  let store: InMemoryVectorStoreAdapter;
  let llm: MockLlmAdapter;

  beforeEach(async () => {
    embeddings = new FakeEmbeddingAdapter();
    store = new InMemoryVectorStoreAdapter();
    llm = new MockLlmAdapter();
    const paragraphs = Array.from(
      { length: 7 },
      (_, i) => `Policy note ${i}: refunds rule ${i}.`,
    );
    paragraphs.push('Shipping takes a week.');
    await new IngestDocumentUseCase(embeddings, store).execute({
      documentId: 'handbook',
      text: paragraphs.join('\n\n'),
    });
  });

  it('streams the LLM answer when relevant chunks are found', async () => {
    const useCase = new AskQuestionUseCase(embeddings, store, llm);

    expect(await collect(useCase.execute('What is the refunds policy?'))).toBe(
      MOCK_LLM_ANSWER,
    );
  });

  it('sends the top 5 chunks as context, with the question after them', async () => {
    const stream = vi.spyOn(llm, 'stream');
    const useCase = new AskQuestionUseCase(embeddings, store, llm);

    await collect(useCase.execute('What is the refunds policy?'));

    const { system, prompt } = stream.mock.calls[0][0];
    expect(system).toMatch(/only the information inside the <context> tags/);
    expect(prompt.match(/^\[\d\] \(document handbook/gm)).toHaveLength(5);
    expect(prompt).not.toContain('Shipping');
    expect(
      prompt.trimEnd().endsWith('Question: What is the refunds policy?'),
    ).toBe(true);
  });

  it('answers "not enough information" without calling the LLM when nothing matches', async () => {
    const stream = vi.spyOn(llm, 'stream');
    const useCase = new AskQuestionUseCase(embeddings, store, llm);

    expect(await collect(useCase.execute('Who won the cup final?'))).toBe(
      NO_ANSWER_MESSAGE,
    );
    expect(stream).not.toHaveBeenCalled();
  });

  it('answers "not enough information" when the store is empty', async () => {
    const useCase = new AskQuestionUseCase(
      embeddings,
      new InMemoryVectorStoreAdapter(),
      llm,
    );

    expect(await collect(useCase.execute('What is the refunds policy?'))).toBe(
      NO_ANSWER_MESSAGE,
    );
  });

  it('treats chunks at or below minScore as not found', async () => {
    const useCase = new AskQuestionUseCase(embeddings, store, llm, {
      minScore: 0.99,
    });

    expect(await collect(useCase.execute('What is the refunds policy?'))).toBe(
      NO_ANSWER_MESSAGE,
    );
  });
});
