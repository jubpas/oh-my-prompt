import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { loadConfig, DEFAULT_BASE_URLS, DEFAULT_MODELS } from "./index.js";

/**
 * Environment variables that {@link loadConfig} reads. They are cleared before
 * each test and restored afterwards so cases stay deterministic and isolated
 * regardless of the ambient shell environment.
 */
const ENV_KEYS = [
  "THAI_REWRITE_API_KEY",
  "THAI_REWRITE_PROVIDER",
  "THAI_REWRITE_BASE_URL",
  "THAI_REWRITE_MODEL",
] as const;

const savedEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("loadConfig", () => {
  it("throws when THAI_REWRITE_API_KEY is missing", () => {
    expect(() => loadConfig()).toThrow("THAI_REWRITE_API_KEY is required");
  });

  it("returns a config carrying the API key from the environment", () => {
    process.env.THAI_REWRITE_API_KEY = "sk-env-123";

    const config = loadConfig();

    expect(config.apiKey).toBe("sk-env-123");
  });

  it("defaults the provider to openai when none is set", () => {
    process.env.THAI_REWRITE_API_KEY = "sk-test";

    const config = loadConfig();

    expect(config.provider).toBe("openai");
  });

  it("honours THAI_REWRITE_PROVIDER=anthropic", () => {
    process.env.THAI_REWRITE_API_KEY = "sk-test";
    process.env.THAI_REWRITE_PROVIDER = "anthropic";

    const config = loadConfig();

    expect(config.provider).toBe("anthropic");
  });

  it("throws a descriptive error for an unknown provider", () => {
    process.env.THAI_REWRITE_API_KEY = "sk-test";
    process.env.THAI_REWRITE_PROVIDER = "does-not-exist";

    expect(() => loadConfig()).toThrow(
      /Invalid provider "does-not-exist"\. Must be one of:/,
    );
  });

  it("lets overrides take precedence over environment variables", () => {
    process.env.THAI_REWRITE_API_KEY = "env-key";
    process.env.THAI_REWRITE_PROVIDER = "openai";

    const config = loadConfig({ apiKey: "override-key", provider: "anthropic" });

    expect(config.apiKey).toBe("override-key");
    expect(config.provider).toBe("anthropic");
  });

  it("defaults baseURL to DEFAULT_BASE_URLS[provider]", () => {
    process.env.THAI_REWRITE_API_KEY = "sk-test";
    process.env.THAI_REWRITE_PROVIDER = "anthropic";

    const config = loadConfig();

    expect(config.baseURL).toBe(DEFAULT_BASE_URLS.anthropic);
  });

  it("defaults model to DEFAULT_MODELS[provider]", () => {
    process.env.THAI_REWRITE_API_KEY = "sk-test";
    process.env.THAI_REWRITE_PROVIDER = "ollama";

    const config = loadConfig();

    expect(config.model).toBe(DEFAULT_MODELS.ollama);
  });
});
