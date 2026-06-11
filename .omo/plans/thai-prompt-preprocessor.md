# Plan: Thai Prompt Preprocessor Plugin

## Overview

Build a Thai-to-English prompt preprocessor that integrates with both **opencode** and **Claude Code CLI**. When explicitly triggered by the user (short command/flag), the tool sends the Thai prompt to a configurable LLM API, rewrites it into clear English, then passes the result to the main AI process. On failure, it warns and passes the original prompt through unchanged.

## Architecture

### opencode Integration
- **Mechanism**: Native TypeScript plugin using the `chat.message` hook
- **Hook**: `chat.message` fires before the user message is saved and before the model payload is built — supports true prompt mutation
- **Trigger**: `/th` slash command registered via the plugin's `commands/` directory
- **Config**: `opencode.json` plugin options + environment variables for secrets
- **Files**: `.opencode/plugins/thai-rewrite.ts`, `.opencode/package.json`, `opencode.json`

### Claude Code Integration
- **Mechanism**: External wrapper script `th` (because `UserPromptSubmit` hook cannot mutate prompt text)
- **Trigger**: User runs `th "Thai prompt here"` or pipes: `echo "Thai prompt" | th`
- **Behavior**: Preprocesses Thai → English via LLM API, then calls `claude` with the rewritten prompt
- **Config**: `~/.claude/settings.json` for hook registration; env vars for secrets
- **Files**: `src/cli/th.ts` (compiled to `dist/th.js`), install script

### Shared Core
- `src/preprocessor/index.ts` — Thai detection + LLM rewrite logic
- `src/providers/index.ts` — configurable provider abstraction (OpenAI-compatible API)
- `src/config/index.ts` — config schema, env var loading, validation
- `package.json`, `tsconfig.json`, `vitest.config.ts` — project scaffold

## Configuration Schema

```jsonc
// opencode.json
{
  "plugin": [["./opencode-plugin/index.ts", {
    "provider": "openai",          // openai | anthropic | ollama | openrouter
    "model": "gpt-4o-mini",
    "baseURL": "https://api.openai.com/v1",  // optional override
    "command": "th"                // slash command name (default: "th")
  }]]
}
```

Environment variables (secrets):
- `THAI_REWRITE_API_KEY` — API key for the preprocessing LLM
- `THAI_REWRITE_BASE_URL` — optional base URL override
- `THAI_REWRITE_MODEL` — optional model override
- `THAI_REWRITE_PROVIDER` — optional provider override

## TODOs

- [x] 1. Project scaffold — create `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore` for a Bun/TypeScript project
- [x] 2. Config module — create `src/config/index.ts` with schema, env var loading, and validation; export `loadConfig()` returning typed config object
- [x] 3. Provider abstraction — create `src/providers/index.ts` with `rewriteThaiToEnglish(prompt: string, config: Config): Promise<string>` supporting OpenAI-compatible API calls
- [x] 4. Thai detection — create `src/preprocessor/detect.ts` with `isThai(text: string): boolean` using Unicode range check (U+0E00–U+0E7F)
- [x] 5. Preprocessor core — create `src/preprocessor/index.ts` with `preprocessPrompt(text: string, config: Config): Promise<{rewritten: string; wasThaiDetected: boolean; skipped: boolean}>` with warn+passthrough on failure
- [x] 6. Unit tests — create `src/preprocessor/index.test.ts` and `src/config/index.test.ts` covering: Thai detection, English passthrough, API failure fallback, config validation
- [x] 7. opencode plugin — create `opencode-plugin/index.ts` implementing the Plugin interface with `chat.message` hook that calls preprocessor when `/th` command is active; register slash command
- [x] 8. opencode config — create `opencode.json` wiring the plugin with default config; create `opencode-plugin/package.json` for plugin deps
- [x] 9. Claude Code wrapper CLI — create `src/cli/th.ts` as a standalone Node/Bun script that reads prompt from args or stdin, calls preprocessor, then execs `claude` with the rewritten prompt; support `--help`, `--dry-run`, `--no-fallback` flags
- [x] 10. Build & install script — create build scripts to compile `src/cli/th.ts` → `dist/th.js`; create `install.sh` that symlinks `dist/th.js` to `~/.local/bin/th`
- [x] 11. README — document installation, configuration, usage for both opencode and Claude Code, env vars, and failure behavior

## Final Verification Wave

- [x] F1. Code quality review — verify no stubs/TODOs/hardcoded values remain; all error paths handled; TypeScript strict mode passes; no `as any` or `@ts-ignore`
- [x] F2. Test coverage review — verify unit tests cover Thai detection, English passthrough, API failure fallback, config validation, and CLI flag behavior
- [x] F3. Integration smoke test — verify opencode plugin loads without error in a test opencode.json; verify `th --dry-run "สวัสดี"` outputs rewritten English prompt without calling `claude`
- [x] F4. Documentation review — verify README covers all installation paths, all config options, both CLI targets, and failure behavior clearly

## Dependency Map

```
T1 (scaffold)
  └─> T2 (config)
        └─> T3 (provider)
              └─> T5 (preprocessor core)
  └─> T4 (Thai detection)
        └─> T5 (preprocessor core)
              └─> T6 (unit tests)
              └─> T7 (opencode plugin)
              └─> T9 (Claude Code CLI)
  └─> T7 (opencode plugin)
        └─> T8 (opencode config)
  └─> T9 (Claude Code CLI)
        └─> T10 (build + install)
T6, T8, T10, T11 → F1, F2, F3, F4
```

**Parallel batches:**
1. `T1` alone (scaffold must exist first)
2. `T2` + `T4` in parallel (both depend only on T1)
3. `T3` after T2; `T5` after T2+T4
4. `T6` + `T7` + `T9` in parallel (all depend on T5)
5. `T8` after T7; `T10` after T9
6. `T11` after T8+T10
7. Final Wave: `F1` + `F2` + `F3` + `F4` in parallel
