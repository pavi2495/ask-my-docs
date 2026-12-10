import { useState, type FormEvent } from 'react';
import { useChat, type ChatMessage } from './useChat';

export function ChatPanel() {
  const { messages, isStreaming, ask, stop } = useChat();
  const [question, setQuestion] = useState('');

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    ask(question);
    setQuestion('');
  };

  return (
    <section className="panel chat" aria-labelledby="chat-heading">
      <h2 id="chat-heading">Ask a question</h2>

      <ol className="messages" role="log" aria-live="polite">
        {messages.length === 0 && (
          <li className="empty">Add a document, then ask about it.</li>
        )}
        {messages.map((message) => (
          <Message key={message.id} message={message} />
        ))}
      </ol>

      <form className="ask" onSubmit={onSubmit}>
        <label htmlFor="question" className="visually-hidden">
          Question
        </label>
        <input
          id="question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. How long do refunds take?"
          maxLength={2000}
          autoComplete="off"
        />
        {isStreaming ? (
          <button type="button" onClick={stop}>
            Stop
          </button>
        ) : (
          <button type="submit" disabled={!question.trim()}>
            Send
          </button>
        )}
      </form>
    </section>
  );
}

function Message({ message }: { message: ChatMessage }) {
  const waiting = message.status === 'streaming' && message.text === '';
  return (
    <li className={`message ${message.role}`}>
      <span className="visually-hidden">
        {message.role === 'user' ? 'You:' : 'Answer:'}
      </span>
      {waiting ? (
        <span className="muted">Thinking…</span>
      ) : (
        <span className="text">{message.text}</span>
      )}
      {message.status === 'stopped' && (
        <span className="muted"> (stopped)</span>
      )}
      {message.status === 'error' && (
        <p className="error" role="alert">
          {message.error}
        </p>
      )}
    </li>
  );
}
