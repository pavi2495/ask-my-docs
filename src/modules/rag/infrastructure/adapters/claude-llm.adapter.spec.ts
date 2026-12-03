import type Anthropic from '@anthropic-ai/sdk';
import {
  CLAUDE_REFUSAL_MESSAGE,
  ClaudeLlmAdapter,
} from './claude-llm.adapter.js';

/** A stand-in for the SDK's message stream: async-iterable events plus finalMessage(). No network. */
function fakeClient(events: unknown[], stopReason = 'end_turn') {
  const stream = vi.fn(() => ({
    async *[Symbol.asyncIterator]() {
      yield* events;
    },
    finalMessage: async () => ({ stop_reason: stopReason }),
  }));
  return {
    client: { beta: { messages: { stream } } } as unknown as Anthropic,
    stream,
  };
}

const textDelta = (text: string) => ({
  type: 'content_block_delta',
  index: 0,
  delta: { type: 'text_delta', text },
});

async function collect(stream: AsyncIterable<string>): Promise<string[]> {
  const out: string[] = [];
  for await (const fragment of stream) out.push(fragment);
  return out;
}

describe('ClaudeLlmAdapter', () => {
  it('yields only the text deltas of the stream', async () => {
    const { client } = fakeClient([
      { type: 'message_start' },
      {
        type: 'content_block_start',
        index: 0,
        content_block: { type: 'thinking' },
      },
      {
        type: 'content_block_delta',
        index: 0,
        delta: { type: 'thinking_delta', thinking: '…' },
      },
      textDelta('Refunds take '),
      textDelta('30 days.'),
      { type: 'message_stop' },
    ]);

    const fragments = await collect(
      new ClaudeLlmAdapter(client).stream({ system: 's', prompt: 'p' }),
    );

    expect(fragments).toEqual(['Refunds take ', '30 days.']);
  });

  it('sends the system prompt, the prompt and the configured model, with server-side fallbacks', async () => {
    const { client, stream } = fakeClient([]);

    await collect(
      new ClaudeLlmAdapter(client, { model: 'claude-test' }).stream({
        system: 'rules',
        prompt: 'question',
      }),
    );

    expect(stream).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'claude-test',
        system: 'rules',
        messages: [{ role: 'user', content: 'question' }],
        fallbacks: 'default',
        betas: ['server-side-fallback-2026-07-01'],
      }),
    );
  });

  it('ends with a refusal notice when the model declines', async () => {
    const { client } = fakeClient([], 'refusal');

    const fragments = await collect(
      new ClaudeLlmAdapter(client).stream({ system: 's', prompt: 'p' }),
    );

    expect(fragments).toEqual([CLAUDE_REFUSAL_MESSAGE]);
  });
});
