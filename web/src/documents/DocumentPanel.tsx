import { useState, type FormEvent } from 'react';
import { ingestDocument } from '../api/chatApi';

type Status =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; documentId: string; chunkCount: number }
  | { kind: 'error'; message: string };

export function DocumentPanel() {
  const [text, setText] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setStatus({ kind: 'saving' });
    try {
      const result = await ingestDocument(text, documentId.trim() || undefined);
      setStatus({ kind: 'saved', ...result });
      setText('');
    } catch (error) {
      setStatus({
        kind: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Could not add the document.',
      });
    }
  };

  return (
    <section className="panel documents" aria-labelledby="documents-heading">
      <h2 id="documents-heading">Add a document</h2>
      <form onSubmit={onSubmit}>
        <label htmlFor="document-id">Name (optional)</label>
        <input
          id="document-id"
          value={documentId}
          onChange={(e) => setDocumentId(e.target.value)}
          placeholder="handbook"
          maxLength={200}
        />
        <label htmlFor="document-text">Text</label>
        <textarea
          id="document-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste text here. Blank lines separate paragraphs."
          rows={12}
          maxLength={100_000}
        />
        <button
          type="submit"
          disabled={!text.trim() || status.kind === 'saving'}
        >
          {status.kind === 'saving' ? 'Adding…' : 'Add document'}
        </button>
      </form>
      {status.kind === 'saved' && (
        <p role="status">
          Added {status.chunkCount}{' '}
          {status.chunkCount === 1 ? 'paragraph' : 'paragraphs'} as “
          {status.documentId}”.
        </p>
      )}
      {status.kind === 'error' && (
        <p className="error" role="alert">
          {status.message}
        </p>
      )}
    </section>
  );
}
