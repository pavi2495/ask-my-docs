import { useCallback, useEffect, useRef, useState } from 'react';
import { streamAnswer } from '../api/chatApi';

export type MessageStatus = 'streaming' | 'done' | 'stopped' | 'error';

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  status: MessageStatus;
  error?: string;
}

/**
 * Chat state: the message list and the one answer stream that may be open.
 * One stream at a time keeps the UI simple; a new question waits for the answer (or Stop).
 */
export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const stopStream = useRef<(() => void) | null>(null);
  const nextId = useRef(0);

  // Close an open stream when the component unmounts.
  useEffect(() => () => stopStream.current?.(), []);

  const update = useCallback(
    (id: number, change: (m: ChatMessage) => ChatMessage) => {
      setMessages((all) => all.map((m) => (m.id === id ? change(m) : m)));
    },
    [],
  );

  const ask = useCallback(
    (input: string) => {
      const question = input.trim();
      if (!question || stopStream.current) return;

      const answerId = nextId.current + 1;
      setMessages((all) => [
        ...all,
        { id: nextId.current, role: 'user', text: question, status: 'done' },
        { id: answerId, role: 'assistant', text: '', status: 'streaming' },
      ]);
      nextId.current += 2;

      stopStream.current = streamAnswer(question, {
        onToken: (text) =>
          update(answerId, (m) => ({ ...m, text: m.text + text })),
        onDone: () => {
          stopStream.current = null;
          update(answerId, (m) => ({ ...m, status: 'done' }));
        },
        onError: (error) => {
          stopStream.current = null;
          update(answerId, (m) => ({ ...m, status: 'error', error }));
        },
      });
    },
    [update],
  );

  const stop = useCallback(() => {
    stopStream.current?.();
    stopStream.current = null;
    setMessages((all) =>
      all.map((m) =>
        m.status === 'streaming' ? { ...m, status: 'stopped' } : m,
      ),
    );
  }, []);

  const isStreaming = messages.some((m) => m.status === 'streaming');
  return { messages, isStreaming, ask, stop };
}
