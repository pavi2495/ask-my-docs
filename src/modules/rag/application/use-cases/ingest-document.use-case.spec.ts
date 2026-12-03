import { FakeEmbeddingAdapter } from '../../infrastructure/adapters/fake-embedding.adapter.js';
import { InMemoryVectorStoreAdapter } from '../../infrastructure/adapters/in-memory-vector-store.adapter.js';
import { IngestDocumentUseCase } from './ingest-document.use-case.js';

describe('IngestDocumentUseCase', () => {
  let embeddings: FakeEmbeddingAdapter;
  let store: InMemoryVectorStoreAdapter;
  let useCase: IngestDocumentUseCase;

  beforeEach(() => {
    embeddings = new FakeEmbeddingAdapter();
    store = new InMemoryVectorStoreAdapter();
    useCase = new IngestDocumentUseCase(embeddings, store);
  });

  it('stores one embedded chunk per paragraph under the given document id', async () => {
    const result = await useCase.execute({
      documentId: 'handbook',
      text: 'Refunds take 30 days.\n\nShipping takes a week.',
    });

    expect(result).toEqual({ documentId: 'handbook', chunkCount: 2 });
    const [query] = await embeddings.embed(['refunds']);
    const found = await store.search(query, 5);
    expect(found.map((r) => r.chunk.id).sort()).toEqual([
      'handbook:0',
      'handbook:1',
    ]);
    expect(found[0].chunk.text).toBe('Refunds take 30 days.');
  });

  it('generates a document id when none is given', async () => {
    const result = await useCase.execute({ text: 'Some text.' });

    expect(result.documentId).toMatch(/^[0-9a-f-]{36}$/);
    expect(result.chunkCount).toBe(1);
  });

  it('embeds all chunks in one call', async () => {
    const embed = vi.spyOn(embeddings, 'embed');

    await useCase.execute({ text: 'A.\n\nB.\n\nC.' });

    expect(embed).toHaveBeenCalledTimes(1);
    expect(embed).toHaveBeenCalledWith(['A.', 'B.', 'C.']);
  });

  it('stores nothing and skips embedding for blank text', async () => {
    const embed = vi.spyOn(embeddings, 'embed');
    const upsert = vi.spyOn(store, 'upsert');

    const result = await useCase.execute({ text: ' \n\n ' });

    expect(result.chunkCount).toBe(0);
    expect(embed).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });
});
