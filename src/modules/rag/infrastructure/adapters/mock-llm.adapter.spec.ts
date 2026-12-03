import { MOCK_LLM_ANSWER, MockLlmAdapter } from './mock-llm.adapter.js';

describe('MockLlmAdapter', () => {
  it('streams the fixed answer in several fragments', async () => {
    const fragments: string[] = [];
    for await (const fragment of new MockLlmAdapter().stream({
      system: 's',
      prompt: 'p',
    })) {
      fragments.push(fragment);
    }

    expect(fragments.length).toBeGreaterThan(1);
    expect(fragments.join('')).toBe(MOCK_LLM_ANSWER);
  });
});
