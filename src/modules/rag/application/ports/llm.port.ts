export const LLM_PORT = Symbol('LLM_PORT');

export interface LlmRequest {
  /** Instructions that frame the answer (role, rules, refusal behaviour). */
  system: string;
  /** The user-facing prompt: retrieved context plus the question. */
  prompt: string;
}

/** A language model that streams its answer as text fragments. */
export interface LlmPort {
  stream(request: LlmRequest): AsyncIterable<string>;
}
