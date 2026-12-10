import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeEventSource } from '../test/fakeEventSource';
import { ingestDocument, streamAnswer } from './chatApi';

describe('streamAnswer', () => {
  const handlers = () => ({
    onToken: vi.fn(),
    onDone: vi.fn(),
    onError: vi.fn(),
  });

  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens the stream with the question URL-encoded', () => {
    streamAnswer('refunds & returns?', handlers());

    expect(FakeEventSource.latest().url).toBe(
      '/chat/stream?q=refunds%20%26%20returns%3F',
    );
  });

  it('passes tokens in order, then closes on done', () => {
    const h = handlers();
    streamAnswer('q', h);
    const source = FakeEventSource.latest();

    source.emit('token', { text: 'Refunds' });
    source.emit('token', { text: ' take 30 days.' });
    source.emit('done', {});

    expect(h.onToken.mock.calls).toEqual([['Refunds'], [' take 30 days.']]);
    expect(h.onDone).toHaveBeenCalledOnce();
    expect(source.closed).toBe(true);
  });

  it('reports the server message and closes on a failed event', () => {
    const h = handlers();
    streamAnswer('q', h);
    const source = FakeEventSource.latest();

    source.emit('failed', { message: 'Something went wrong while answering.' });

    expect(h.onError).toHaveBeenCalledWith(
      'Something went wrong while answering.',
    );
    expect(h.onDone).not.toHaveBeenCalled();
    expect(source.closed).toBe(true);
  });

  it('closes instead of reconnecting on a connection error, and reports it once', () => {
    const h = handlers();
    streamAnswer('q', h);
    const source = FakeEventSource.latest();

    source.fail();
    source.fail();

    expect(source.closed).toBe(true);
    expect(h.onError).toHaveBeenCalledOnce();
    expect(h.onError).toHaveBeenCalledWith('Could not reach the server.');
  });

  it('stops delivering events once the caller stops the stream', () => {
    const h = handlers();
    const stop = streamAnswer('q', h);
    const source = FakeEventSource.latest();

    stop();
    source.emit('token', { text: 'late' });
    source.emit('done', {});

    expect(source.closed).toBe(true);
    expect(h.onToken).not.toHaveBeenCalled();
    expect(h.onDone).not.toHaveBeenCalled();
  });
});

describe('ingestDocument', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the text and returns the result', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ documentId: 'handbook', chunkCount: 2 }),
          { status: 201 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(ingestDocument('Some text.', 'handbook')).resolves.toEqual({
      documentId: 'handbook',
      chunkCount: 2,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/chat/ingest',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ text: 'Some text.', documentId: 'handbook' }),
      }),
    );
  });

  it('leaves out an empty document id', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('{}', { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    await ingestDocument('Some text.');

    expect(fetchMock.mock.calls[0][1].body).toBe(
      JSON.stringify({ text: 'Some text.' }),
    );
  });

  it('throws with the status on an HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('{}', { status: 400 })),
    );

    await expect(ingestDocument('')).rejects.toThrow(
      'Could not add the document (HTTP 400).',
    );
  });
});
