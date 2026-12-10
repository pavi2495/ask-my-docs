/** Client for the Nest chat API. Paths are relative: Vite proxies /chat to the API in development. */

export interface IngestResult {
  documentId: string;
  chunkCount: number;
}

export async function ingestDocument(
  text: string,
  documentId?: string,
): Promise<IngestResult> {
  const response = await fetch('/chat/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(documentId ? { text, documentId } : { text }),
  });
  if (!response.ok) {
    throw new Error(`Could not add the document (HTTP ${response.status}).`);
  }
  return (await response.json()) as IngestResult;
}

export interface StreamHandlers {
  /** Called once per answer fragment, in order. */
  onToken: (text: string) => void;
  /** The answer is complete. */
  onDone: () => void;
  /** The answer failed or the connection did; no more callbacks follow. */
  onError: (message: string) => void;
}

/**
 * Streams the answer to `question` over Server-Sent Events.
 * Returns a function that stops the stream (for a Stop button or on unmount).
 */
export function streamAnswer(
  question: string,
  handlers: StreamHandlers,
): () => void {
  const source = new EventSource(
    `/chat/stream?q=${encodeURIComponent(question)}`,
  );
  let finished = false;
  // EventSource reconnects on its own whenever a stream ends, so close it on every ending.
  const finish = (callback: () => void) => {
    if (finished) return;
    finished = true;
    source.close();
    callback();
  };

  source.addEventListener('token', (event) => {
    if (!finished) handlers.onToken(parseData<{ text: string }>(event).text);
  });
  source.addEventListener('done', () => finish(handlers.onDone));
  source.addEventListener('failed', (event) =>
    finish(() =>
      handlers.onError(parseData<{ message: string }>(event).message),
    ),
  );
  // Fires for connection problems: server down, or an HTTP error such as a 400 for a bad question.
  source.onerror = () =>
    finish(() => handlers.onError('Could not reach the server.'));

  return () => {
    finished = true;
    source.close();
  };
}

function parseData<T>(event: Event): T {
  return JSON.parse((event as MessageEvent<string>).data) as T;
}
