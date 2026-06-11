/**
 * Core orchestration for the Thai prompt preprocessor.
 *
 * Ties together Thai detection ({@link isThai}) and LLM rewriting
 * ({@link rewriteThaiToEnglish}) behind a single, never-throwing entry point.
 *
 * Failure policy: preprocessing must never block or break the caller. When the
 * text is not Thai, or when the rewrite fails for any reason, the original
 * prompt is returned unchanged. Rewrite failures are reported to stderr via
 * {@link console.warn} before falling back.
 */

import type { Config } from "../config/index.js";
import { isThai } from "./detect.js";
import { rewriteThaiToEnglish } from "../providers/index.js";

/** Outcome of a single {@link preprocessPrompt} call. */
export interface PreprocessResult {
  /** The text to use downstream — rewritten English, or the original on skip. */
  rewritten: string;
  /** Whether Thai characters were detected in the input. */
  wasThaiDetected: boolean;
  /** Whether the rewrite was NOT applied (non-Thai input, or rewrite failed). */
  skipped: boolean;
  /** The unmodified input prompt. */
  originalPrompt: string;
}

/**
 * Detect Thai text and, when present, rewrite it to English via the configured
 * LLM provider.
 *
 * Behaviour:
 * 1. If `text` contains no Thai, returns it unchanged with `skipped: true`.
 * 2. Otherwise calls {@link rewriteThaiToEnglish}; on success returns the
 *    rewritten text with `skipped: false`.
 * 3. If the rewrite throws, logs a warning to stderr and returns the original
 *    text with `skipped: true`. Never re-throws.
 *
 * @param text   The user prompt to inspect and (possibly) rewrite.
 * @param config Resolved provider configuration.
 * @returns A {@link PreprocessResult} describing what happened.
 */
export async function preprocessPrompt(
  text: string,
  config: Config,
): Promise<PreprocessResult> {
  if (!isThai(text)) {
    return {
      rewritten: text,
      wasThaiDetected: false,
      skipped: true,
      originalPrompt: text,
    };
  }

  try {
    const result = await rewriteThaiToEnglish(text, config);
    return {
      rewritten: result,
      wasThaiDetected: true,
      skipped: false,
      originalPrompt: text,
    };
  } catch (error) {
    console.warn(
      `[thai-rewrite] Preprocessing failed, using original prompt: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    return {
      rewritten: text,
      wasThaiDetected: true,
      skipped: true,
      originalPrompt: text,
    };
  }
}
