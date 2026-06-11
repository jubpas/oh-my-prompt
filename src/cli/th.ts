#!/usr/bin/env bun
/**
 * `th` — Thai prompt preprocessor wrapper for Claude Code.
 *
 * Reads a Thai prompt (from the first CLI argument, or from stdin when piped),
 * rewrites it to English via the configured LLM provider, then invokes the
 * `claude` CLI with the rewritten prompt.
 *
 * Because Claude Code's `UserPromptSubmit` hook cannot mutate prompt text, this
 * external wrapper is the supported integration path: it performs the rewrite
 * up front and hands the result to `claude` as a direct argument.
 *
 * Failure policy: by default any preprocessing failure (missing configuration
 * or a failed rewrite) is reported to stderr and the original prompt is passed
 * through unchanged. With `--no-fallback`, a preprocessing failure aborts with
 * exit code 1 instead.
 *
 * Usage:
 *   th "<thai prompt>"
 *   echo "<thai prompt>" | th
 *   th --dry-run "<thai prompt>"
 *   th --no-fallback "<thai prompt>"
 *   th --help
 */

import { execFileSync } from "node:child_process";
import { loadConfig, type Config } from "../config/index.js";
import { preprocessPrompt } from "../preprocessor/index.js";

/** Parsed command-line options. */
interface CliOptions {
  /** Whether `--help`/`-h` was requested. */
  help: boolean;
  /** Whether `--dry-run` was requested. */
  dryRun: boolean;
  /** Whether `--no-fallback` was requested. */
  noFallback: boolean;
  /** Prompt assembled from positional arguments, or `undefined` if none given. */
  prompt: string | undefined;
}

/** Help text printed for `--help`/`-h`. */
const HELP_TEXT = `th — Thai prompt preprocessor for Claude Code

Rewrites a Thai prompt into English via an LLM, then runs \`claude\` with the
result. Non-Thai prompts are passed through untouched.

Usage:
  th "<thai prompt>"             Rewrite the prompt argument, then run claude
  echo "<thai prompt>" | th      Read the prompt from stdin, then run claude

Options:
  -h, --help          Show this help and exit
      --dry-run       Print the rewritten prompt and exit without running claude
      --no-fallback   Exit 1 if preprocessing fails, instead of passing the
                      original prompt through to claude

Environment variables:
  THAI_REWRITE_API_KEY    API key for the LLM provider (required for rewriting)
  THAI_REWRITE_BASE_URL   Override the provider's base URL
  THAI_REWRITE_MODEL      Override the model name
  THAI_REWRITE_PROVIDER   Provider id: openai | anthropic | ollama | openrouter
`;

/**
 * Parse `process.argv` (sans the runtime and script entries) into structured
 * {@link CliOptions}. Recognised flags are consumed; every other token is
 * treated as part of the prompt and joined with single spaces.
 */
function parseArgs(argv: string[]): CliOptions {
  let help = false;
  let dryRun = false;
  let noFallback = false;
  const positionals: string[] = [];

  for (const arg of argv) {
    switch (arg) {
      case "-h":
      case "--help":
        help = true;
        break;
      case "--dry-run":
        dryRun = true;
        break;
      case "--no-fallback":
        noFallback = true;
        break;
      default:
        positionals.push(arg);
        break;
    }
  }

  return {
    help,
    dryRun,
    noFallback,
    prompt: positionals.length > 0 ? positionals.join(" ") : undefined,
  };
}

/**
 * Read all of stdin and return it as a trimmed UTF-8 string. Used when no
 * prompt argument is supplied and stdin is piped (non-TTY).
 */
async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8").trim();
}

/**
 * Resolve the prompt to hand to `claude`: load configuration, run the
 * preprocessor, and apply the fallback policy.
 *
 * @param prompt     The trimmed user prompt.
 * @param noFallback When true, abort with exit code 1 on any preprocessing
 *                   failure instead of falling back to the original prompt.
 * @returns The text to pass to `claude` (rewritten English, or the original).
 */
async function resolvePrompt(
  prompt: string,
  noFallback: boolean,
): Promise<string> {
  let config: Config;
  try {
    config = loadConfig();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (noFallback) {
      console.error(`th: preprocessing unavailable: ${message}`);
      process.exit(1);
    }
    console.warn(
      `[thai-rewrite] Configuration error, using original prompt: ${message}`,
    );
    return prompt;
  }

  const result = await preprocessPrompt(prompt, config);

  // A failure is Thai text that could not be rewritten. Non-Thai input is a
  // deliberate skip, not a failure, so it never trips --no-fallback.
  const preprocessingFailed = result.wasThaiDetected && result.skipped;
  if (preprocessingFailed && noFallback) {
    console.error(
      "th: Thai detected but the rewrite failed; aborting (--no-fallback).",
    );
    process.exit(1);
  }

  return result.rewritten;
}

/**
 * Invoke the `claude` CLI with the final prompt as a single, literal argument.
 * The prompt is never interpolated into a shell string, so it cannot inject
 * shell syntax. The child inherits stdio for a normal interactive session and
 * its exit code is propagated via {@link process.exitCode}.
 */
function runClaude(prompt: string): void {
  try {
    execFileSync("claude", [prompt], { stdio: "inherit" });
  } catch (error) {
    const code = exitStatusOf(error);
    if (code !== 0) {
      console.error(
        `th: claude exited with code ${code}`,
      );
    }
    process.exitCode = code;
  }
}

/** Extract a numeric exit status from a child-process error, defaulting to 1. */
function exitStatusOf(error: unknown): number {
  if (typeof error === "object" && error !== null) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") {
      return status;
    }
  }
  return 1;
}

/** Program entry point. */
async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    console.log(HELP_TEXT);
    process.exit(0);
  }

  let prompt = options.prompt;
  if (prompt === undefined) {
    if (process.stdin.isTTY) {
      console.error(
        "th: no prompt provided. Pass a prompt as an argument or pipe one via stdin. See `th --help`.",
      );
      process.exitCode = 1;
      return;
    }
    prompt = await readStdin();
  }

  prompt = prompt.trim();
  if (prompt.length === 0) {
    console.error("th: empty prompt; nothing to do.");
    process.exitCode = 1;
    return;
  }

  const finalPrompt = await resolvePrompt(prompt, options.noFallback);

  if (options.dryRun) {
    console.log(`[dry-run] Rewritten prompt:\n${finalPrompt}`);
    return;
  }

  runClaude(finalPrompt);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[thai-rewrite] Unexpected error: ${message}`);
  process.exitCode = 1;
});
