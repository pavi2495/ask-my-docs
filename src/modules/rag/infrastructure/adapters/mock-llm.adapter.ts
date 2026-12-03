import type { LlmPort, LlmRequest } from '../../application/ports/llm.port.js';

export const MOCK_LLM_ANSWER =
  'This is a mock answer from Ask My Docs. Set LLM_PROVIDER=claude for a real one.';

/**
 * Streams a fixed sentence word by word, ignoring the request.
 * Lets the app, the SSE endpoint and the tests run without a network or an API key.
 */
export class MockLlmAdapter implements LlmPort {
  async *stream(_request: LlmRequest): AsyncIterable<string> {
    const words = MOCK_LLM_ANSWER.split(' ');
    for (const [i, word] of words.entries()) {
      yield i === 0 ? word : ` ${word}`;
    }
  }
}
