import Anthropic from '@anthropic-ai/sdk';
import type { LlmPort, LlmRequest } from '../../application/ports/llm.port.js';

export const CLAUDE_REFUSAL_MESSAGE =
  'The model declined to answer this question.';

export interface ClaudeLlmOptions {
  model: string;
  /** Upper bound on the answer; a ceiling, not a target, so it costs nothing unless used. */
  maxTokens: number;
  /** Thinking depth. Opus 5.5 defaults to medium; set here so the choice is visible. */
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
}

const DEFAULT_OPTIONS: ClaudeLlmOptions = {
  model: 'claude-opus-5-5',
  maxTokens: 64000,
  effort: 'medium',
};

/**
 * Streams answers from Claude through the official SDK. The client reads ANTHROPIC_API_KEY
 * (or another configured credential) itself. Server-side fallbacks re-run a request that
 * the model's safety classifiers decline on a recommended fallback model, in the same call.
 */
export class ClaudeLlmAdapter implements LlmPort {
  private readonly options: ClaudeLlmOptions;

  constructor(
    private readonly client: Anthropic,
    options: Partial<ClaudeLlmOptions> = {},
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  async *stream({ system, prompt }: LlmRequest): AsyncIterable<string> {
    const stream = this.client.beta.messages.stream({
      model: this.options.model,
      max_tokens: this.options.maxTokens,
      output_config: { effort: this.options.effort },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: [{ role: 'user', content: prompt }],
    });

    for await (const event of stream) {
      if (
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta'
      ) {
        yield event.delta.text;
      }
    }

    // Every model in the fallback chain declined: say so instead of ending silently.
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') {
      yield CLAUDE_REFUSAL_MESSAGE;
    }
  }
}
