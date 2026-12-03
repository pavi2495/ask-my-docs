import { ClaudeLlmAdapter } from './adapters/claude-llm.adapter.js';
import { MockLlmAdapter } from './adapters/mock-llm.adapter.js';
import { createLlmAdapter } from './llm-provider.js';

describe('createLlmAdapter', () => {
  it('defaults to the mock adapter', () => {
    expect(createLlmAdapter()).toBeInstanceOf(MockLlmAdapter);
    expect(createLlmAdapter('mock')).toBeInstanceOf(MockLlmAdapter);
  });

  it('builds the Claude adapter for "claude" without calling the API', () => {
    expect(createLlmAdapter('claude')).toBeInstanceOf(ClaudeLlmAdapter);
  });

  it('rejects an unknown provider', () => {
    expect(() => createLlmAdapter('gpt')).toThrow(/Unknown LLM_PROVIDER "gpt"/);
  });
});
