/**
 * LLM provider abstraction layer for the Thai prompt preprocessor.
 *
 * Performs the actual HTTP call to the configured LLM API to rewrite a Thai
 * prompt into a clear, well-structured English prompt. All four supported
 * providers (openai, anthropic, ollama, openrouter) are reached through the
 * OpenAI-compatible `/chat/completions` endpoint, so a single code path serves
 * every provider.
 *
 * The HTTP transport is the built-in {@link fetch} — no third-party HTTP client
 * is used. Failures are surfaced as thrown {@link Error}s so the preprocessor
 * core can decide how to recover (it warns and passes the original prompt
 * through unchanged).
 */

import type { Config } from "../config/index.js";

/**
 * System prompt that instructs the LLM how to rewrite the user's Thai text.
 * Kept terse and directive so the model returns only the rewritten prompt.
 */
const SYSTEM_PROMPT =
  "You are a prompt rewriting assistant. Convert the following Thai text into a clear, well-structured English prompt that preserves the original intent. Return ONLY the rewritten prompt, no explanations.";

/** Sampling temperature — low for deterministic, faithful rewrites. */
const TEMPERATURE = 0.3;

/** Upper bound on tokens generated for the rewritten prompt. */
const MAX_TOKENS = 1024;

/**
 * Minimal shape of an OpenAI-compatible chat completion response. Only the
 * fields this module consumes are declared, and every field is optional so a
 * malformed payload narrows to "empty" rather than crashing.
 */
interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

/**
 * Rewrite a Thai prompt into a clear English prompt via the configured LLM.
 *
 * Sends an OpenAI-compatible chat completion request to
 * `${config.baseURL}/chat/completions` and returns the model's rewritten text.
 *
 * @param prompt The original Thai prompt to rewrite.
 * @param config Fully-resolved configuration (provider, model, baseURL, apiKey).
 * @returns The rewritten English prompt, trimmed of surrounding whitespace.
 * @throws {Error} If the HTTP response status is not 2xx.
 * @throws {Error} If the response contains no usable content.
 */
export async function rewriteThaiToEnglish(
  prompt: string,
  config: Config,
): Promise<string> {
  const endpoint = `${config.baseURL.replace(/\/+$/, "")}/chat/completions`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      max_tokens: MAX_TOKENS,
      temperature: TEMPERATURE,
    }),
  });

  if (!response.ok) {
    throw new Error(`LLM API error: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as ChatCompletionResponse;
  const content = data.choices?.[0]?.message?.content;

  if (
    content === null ||
    content === undefined ||
    content.trim().length === 0
  ) {
    throw new Error("LLM API returned empty response");
  }

  return content.trim();
}
