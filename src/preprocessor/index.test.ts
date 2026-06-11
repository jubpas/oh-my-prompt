import { describe, it, expect, vi, beforeEach } from "vitest";

import { isThai, thaiCharRatio } from "./detect.js";
import { preprocessPrompt } from "./index.js";
import { rewriteThaiToEnglish } from "../providers/index.js";
import type { Config } from "../config/index.js";

// Replace the real provider with a mock so no HTTP call is ever made.
vi.mock("../providers/index.js", () => ({
  rewriteThaiToEnglish: vi.fn(),
}));

const TEST_CONFIG: Config = {
  provider: "openai",
  model: "gpt-4o-mini",
  baseURL: "https://api.openai.com/v1",
  apiKey: "test-api-key",
  command: "th",
};

describe("isThai", () => {
  it("returns true for Thai text", () => {
    expect(isThai("สวัสดี")).toBe(true);
  });

  it("returns false for English text", () => {
    expect(isThai("Hello")).toBe(false);
  });

  it("returns true for mixed Thai and English text", () => {
    expect(isThai("Hello สวัสดี world")).toBe(true);
  });

  it("returns false for an empty string", () => {
    expect(isThai("")).toBe(false);
  });
});

describe("thaiCharRatio", () => {
  it("returns ~1.0 for pure Thai text", () => {
    expect(thaiCharRatio("สวัสดี")).toBeCloseTo(1.0, 5);
  });

  it("returns 0 for an empty string", () => {
    expect(thaiCharRatio("")).toBe(0);
  });

  it("returns the fraction of Thai characters for mixed text", () => {
    // "กข12": 2 Thai characters out of 4 total -> 0.5
    expect(thaiCharRatio("กข12")).toBeCloseTo(0.5, 5);
  });
});

describe("preprocessPrompt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("skips non-Thai input and returns the original prompt unchanged", async () => {
    const prompt = "Hello world";

    const result = await preprocessPrompt(prompt, TEST_CONFIG);

    expect(result.skipped).toBe(true);
    expect(result.wasThaiDetected).toBe(false);
    expect(result.rewritten).toBe(prompt);
    expect(result.rewritten).toBe(result.originalPrompt);
    expect(rewriteThaiToEnglish).not.toHaveBeenCalled();
  });

  it("rewrites Thai input via the provider on success", async () => {
    const prompt = "สวัสดีครับ ช่วยเขียนโค้ดหน่อย";
    const rewritten = "Hello, please help me write some code.";
    vi.mocked(rewriteThaiToEnglish).mockResolvedValueOnce(rewritten);

    const result = await preprocessPrompt(prompt, TEST_CONFIG);

    expect(result.skipped).toBe(false);
    expect(result.wasThaiDetected).toBe(true);
    expect(result.rewritten).toBe(rewritten);
    expect(result.originalPrompt).toBe(prompt);
    expect(rewriteThaiToEnglish).toHaveBeenCalledTimes(1);
    expect(rewriteThaiToEnglish).toHaveBeenCalledWith(prompt, TEST_CONFIG);
  });

  it("falls back to the original prompt and warns when the rewrite fails", async () => {
    const prompt = "สวัสดี";
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(rewriteThaiToEnglish).mockRejectedValueOnce(
      new Error("network down"),
    );

    const result = await preprocessPrompt(prompt, TEST_CONFIG);

    expect(result.skipped).toBe(true);
    expect(result.wasThaiDetected).toBe(true);
    expect(result.rewritten).toBe(prompt);
    expect(result.rewritten).toBe(result.originalPrompt);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    warnSpy.mockRestore();
  });
});
