import Anthropic from '@anthropic-ai/sdk';
import type { LlmPort } from '../application/ports/llm.port.js';
import { ClaudeLlmAdapter } from './adapters/claude-llm.adapter.js';
import { MockLlmAdapter } from './adapters/mock-llm.adapter.js';

/**
 * Picks the LLM adapter from LLM_PROVIDER: "mock" (the default) or "claude".
 * An unknown value fails at startup rather than silently falling back to the mock.
 */
export function createLlmAdapter(provider = 'mock'): LlmPort {
  switch (provider) {
    case 'mock':
      return new MockLlmAdapter();
    case 'claude':
      return new ClaudeLlmAdapter(new Anthropic());
    default:
      throw new Error(
        `Unknown LLM_PROVIDER "${provider}". Use "mock" or "claude".`,
      );
  }
}
