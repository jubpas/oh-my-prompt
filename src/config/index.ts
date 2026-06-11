/**
 * Configuration module for the Thai prompt preprocessor.
 *
 * Loads, validates, and exports a fully-resolved, typed {@link Config} from
 * environment variables and/or caller-supplied overrides. Secrets (the API
 * key) are read exclusively from the environment — never hardcoded and never
 * read from disk.
 *
 * Precedence (highest first): overrides -> environment variables -> defaults.
 * Empty / whitespace-only values are treated as "not set" so they fall through
 * to the next source.
 */

/** Supported LLM providers. */
const PROVIDERS = ["openai", "anthropic", "ollama", "openrouter"] as const;

/** Union of supported provider identifiers. */
export type Provider = (typeof PROVIDERS)[number];

/** Fully-resolved configuration. Every field is guaranteed present. */
export interface Config {
  provider: Provider;
  model: string;
  baseURL: string;
  apiKey: string;
  command: string;
}

/** Default API base URL for each provider. */
export const DEFAULT_BASE_URLS: Record<Config["provider"], string> = {
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com",
  ollama: "http://localhost:11434/v1",
  openrouter: "https://openrouter.ai/api/v1",
};

/** Default model for each provider. */
export const DEFAULT_MODELS: Record<Config["provider"], string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-3-haiku-20240307",
  ollama: "llama3",
  openrouter: "openai/gpt-4o-mini",
};

/** Default command/trigger name used to invoke the preprocessor. */
const DEFAULT_COMMAND = "th";

/**
 * Return the first value that is defined and not blank, trimmed of surrounding
 * whitespace. Returns `undefined` when no usable value is found.
 */
function coalesce(...values: Array<string | undefined>): string | undefined {
  for (const value of values) {
    if (value !== undefined && value.trim().length > 0) {
      return value.trim();
    }
  }
  return undefined;
}

/** Type guard: narrow an arbitrary string to a known {@link Provider}. */
function isProvider(value: string): value is Provider {
  return (PROVIDERS as readonly string[]).includes(value);
}

/**
 * Resolve a raw provider string to a {@link Provider}, defaulting to `"openai"`
 * when unset and throwing on an unrecognised value.
 */
function resolveProvider(value: string | undefined): Provider {
  if (value === undefined) {
    return "openai";
  }
  if (!isProvider(value)) {
    throw new Error(
      `Invalid provider "${value}". Must be one of: ${PROVIDERS.join(", ")}`,
    );
  }
  return value;
}

/**
 * Build a fully-resolved {@link Config}.
 *
 * Reads `THAI_REWRITE_API_KEY`, `THAI_REWRITE_BASE_URL`, `THAI_REWRITE_MODEL`
 * and `THAI_REWRITE_PROVIDER` from the environment, merges them with the
 * supplied `overrides`, applies provider-specific defaults for `baseURL` and
 * `model`, and validates that an API key is present.
 *
 * @param overrides Partial config that takes precedence over the environment.
 * @throws {Error} If the resolved provider is unknown.
 * @throws {Error} If no API key can be resolved.
 */
export function loadConfig(overrides: Partial<Config> = {}): Config {
  const env = process.env;

  const provider = resolveProvider(
    coalesce(overrides.provider, env.THAI_REWRITE_PROVIDER),
  );

  const baseURL =
    coalesce(overrides.baseURL, env.THAI_REWRITE_BASE_URL) ??
    DEFAULT_BASE_URLS[provider];

  const model =
    coalesce(overrides.model, env.THAI_REWRITE_MODEL) ??
    DEFAULT_MODELS[provider];

  const command = coalesce(overrides.command) ?? DEFAULT_COMMAND;

  const apiKey = coalesce(overrides.apiKey, env.THAI_REWRITE_API_KEY);
  if (apiKey === undefined) {
    throw new Error("THAI_REWRITE_API_KEY is required");
  }

  return { provider, model, baseURL, apiKey, command };
}
