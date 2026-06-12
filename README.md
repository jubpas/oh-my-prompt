# Thai Prompt Preprocessor

Rewrites Thai prompts into English before your AI assistant ever sees them. Works as a native opencode plugin (true prompt mutation via the `chat.message` hook) and as a standalone `th` CLI wrapper for Claude Code.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Bun-%3E%3D1.0-black)](https://bun.sh/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## Quick Start

**opencode:**
```bash
export THAI_REWRITE_API_KEY=sk-...
# Add the plugin to opencode.jsonc, then:
/th สวัสดี ช่วยเขียนโค้ด Python ให้หน่อย
```

**Claude Code:**
```bash
export THAI_REWRITE_API_KEY=sk-...
bun run install:cli
th "สวัสดี ช่วยเขียนโค้ด Python ให้หน่อย"
```

---

## How to Install

### 🪟 Windows

**Prerequisites — install Bun:**
```powershell
winget install Oven-sh.Bun
# or
powershell -c "irm bun.sh/install.ps1 | iex"
```

**Set the API key (current session):**
```powershell
$env:THAI_REWRITE_API_KEY = "sk-..."
```

**Persistent API key (survives restarts):**
```powershell
[System.Environment]::SetEnvironmentVariable("THAI_REWRITE_API_KEY", "sk-...", "User")
```
Alternatively, set it via System Properties → Environment Variables (GUI).

**opencode plugin:** Copy `opencode-plugin/` and `opencode.jsonc` from this repo into your project root. The plugin loads via Bun on all platforms.

**`th` CLI:**
```powershell
# Build the bundle
bun run build:cli

# Option A — run directly (no install needed)
bun dist\th.js "สวัสดี ช่วยเขียนโค้ด Python ให้หน่อย"

# Option B — copy to a directory in PATH
[System.Environment]::SetEnvironmentVariable("PATH", "$env:USERPROFILE\.local\bin;$env:PATH", "User")
Copy-Item dist\th.js "$env:USERPROFILE\.local\bin\th.js"
# Then invoke as: bun "$env:USERPROFILE\.local\bin\th.js" "prompt"
```

> Windows doesn't execute shebangs natively, so `th` must be called via `bun dist\th.js "..."` or you can create a `th.cmd` wrapper. WSL users can follow the Linux path instead.

---

### 🐧 Linux

**Prerequisites — install Bun:**
```bash
curl -fsSL https://bun.sh/install | bash
```

**Set the API key:**
```bash
export THAI_REWRITE_API_KEY=sk-...
# Make it permanent:
echo 'export THAI_REWRITE_API_KEY=sk-...' >> ~/.bashrc && source ~/.bashrc
```

**opencode plugin:** Copy `opencode-plugin/` and `opencode.jsonc` into your project root.

**`th` CLI — build and install:**
```bash
bun run install:cli
```

This builds `dist/th.js` and copies it to `~/.local/bin/th` (executable, no `sudo` needed).

**Ensure `~/.local/bin` is in PATH:**
```bash
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc && source ~/.bashrc
```

---

### 🍎 macOS

**Prerequisites — install Bun:**
```bash
curl -fsSL https://bun.sh/install | bash
# or via Homebrew:
brew install oven-sh/bun/bun
```

**Set the API key:**
```bash
export THAI_REWRITE_API_KEY=sk-...
# Make it permanent (zsh is the macOS default):
echo 'export THAI_REWRITE_API_KEY=sk-...' >> ~/.zshrc && source ~/.zshrc
```

**opencode plugin:** Copy `opencode-plugin/` and `opencode.jsonc` into your project root.

**`th` CLI — build and install:**
```bash
bun run install:cli
```

**Ensure `~/.local/bin` is in PATH:**
```bash
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc
```

---

## Overview

Thai developers often think and draft prompts in Thai, but most AI models perform better with English input. This tool sits between you and the model: it detects Thai text, rewrites it to English via a configurable LLM, and hands the result to the AI. Non-Thai prompts pass through untouched.

Two integration paths exist because the two tools have different extension models:

- **opencode** exposes a `chat.message` hook that can mutate the prompt before the model sees it. The plugin uses this directly, so the rewrite is invisible to the model.
- **Claude Code** exposes a `UserPromptSubmit` hook, but that hook cannot mutate prompt text. A wrapper binary (`th`) performs the rewrite up front and calls `claude` with the result.

---

## How It Works

```
Thai input
    │
    ▼
[Thai detection]
    │ Thai?
    ├── No  ──► pass through unchanged
    │
    ▼
[LLM rewrite via configured provider]
    │
    ▼
English prompt ──► AI model
```

**opencode path:** The plugin registers on the `chat.message` hook. When you type `/th <text>` or arm the next message with bare `/th`, the hook intercepts the message, rewrites it, and replaces the prompt in-place before opencode sends it to the model.

**Claude Code path:** `th` reads your Thai prompt (argument or stdin), calls the same rewrite logic, then runs `claude "<rewritten prompt>"` as a subprocess. The `claude` process inherits your terminal, so the session feels normal.

---

## Installation — opencode

### 1. Set the API key

```bash
export THAI_REWRITE_API_KEY=sk-...
```

Add this to your shell profile (`~/.bashrc`, `~/.zshrc`, etc.) to make it permanent.

### 2. Add the plugin to `opencode.jsonc`

```jsonc
{
  "plugin": [["./opencode-plugin/index.ts", {
    "provider": "openai",
    "model": "gpt-4o-mini",
    "command": "th"
  }]]
}
```

Place this file at the root of your project (next to `opencode-plugin/`). The `provider`, `model`, and `command` fields are optional defaults; plugin options take precedence over environment variables.

### 3. Use it

**Inline mode** — rewrite the text that follows the command:
```
/th สวัสดี ช่วยเขียนโค้ด Python ให้หน่อย
```

**Arm mode** — bare `/th` arms the preprocessor for the next message only:
```
/th
สวัสดี ช่วยเขียนโค้ด Python ให้หน่อย
```

Both forms result in the model receiving an English rewrite. In inline mode, the `/th` prefix is stripped and the remainder is rewritten immediately. In arm mode, the bare `/th` message arms the preprocessor for the next message — the arm message itself is left untouched by the plugin.

---

## Installation — Claude Code / `th` CLI

Claude Code's `UserPromptSubmit` hook cannot mutate prompt text, so a wrapper binary is the supported path. `th` rewrites the prompt and calls `claude` directly.

### 1. Set the API key

```bash
export THAI_REWRITE_API_KEY=sk-...
```

### 2. Build and install

```bash
bun run install:cli
```

This runs `bun build src/cli/th.ts --outfile dist/th.js --target bun`, copies the bundle to `~/.local/bin/th`, and marks it executable. No `sudo` required.

### 3. Ensure `~/.local/bin` is in your PATH

```bash
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc
```

### 4. Use it

```bash
# Argument form
th "สวัสดี ช่วยเขียนโค้ด Python ให้หน่อย"

# Pipe form
echo "สวัสดี ช่วยเขียนโค้ด Python ให้หน่อย" | th

# Preview the rewrite without running claude
th --dry-run "สวัสดี ช่วยเขียนโค้ด Python ให้หน่อย"
```

---

## Configuration

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `THAI_REWRITE_API_KEY` | **required** | API key for the LLM provider used to rewrite prompts |
| `THAI_REWRITE_PROVIDER` | optional | Provider id: `openai`, `anthropic`, `ollama`, `openrouter` (default: `openai`) |
| `THAI_REWRITE_MODEL` | optional | Override the model name (default depends on provider) |
| `THAI_REWRITE_BASE_URL` | optional | Override the provider's base URL (default depends on provider) |

Precedence: plugin options in `opencode.jsonc` take precedence over environment variables. Environment variables are used as fallback when a plugin option is not set.

### opencode.jsonc plugin options

| Field | Type | Description |
|---|---|---|
| `provider` | string | Provider id (same values as `THAI_REWRITE_PROVIDER`) |
| `model` | string | Model name to use for rewriting |
| `baseURL` | string | Base URL for the provider API |
| `command` | string | Slash-command name (default: `th`) |

Plugin options take precedence over environment variables. Environment variables serve as fallback when a plugin option is not set.

### Supported providers

| Provider | Default model | Default base URL |
|---|---|---|
| `openai` | `gpt-4o-mini` | `https://api.openai.com/v1` |
| `anthropic` | `claude-3-haiku-20240307` | `https://api.anthropic.com` |
| `ollama` | `llama3` | `http://localhost:11434/v1` |
| `openrouter` | `openai/gpt-4o-mini` | `https://openrouter.ai/api/v1` |

### Local LLM setup — OpenAI-compatible API

This project can use any local server that exposes an OpenAI-compatible Chat Completions API (`/v1/chat/completions`). Two common options are Ollama and vLLM.

> Use an instruct/chat model for prompt rewriting. Base models without a chat template may return poor results or fail on chat-completion requests.

#### Option A — Ollama

Install and start Ollama, then pull a chat model:

```bash
ollama pull llama3.2
ollama run llama3.2
```

Configure this tool to call Ollama's OpenAI-compatible endpoint:

```bash
export THAI_REWRITE_PROVIDER=openai
export THAI_REWRITE_MODEL=llama3.2
export THAI_REWRITE_BASE_URL=http://localhost:11434/v1
export THAI_REWRITE_API_KEY=ollama
```

`THAI_REWRITE_API_KEY` is still required by this project, but Ollama ignores the value. Any non-empty dummy value works.

Windows PowerShell equivalent:

```powershell
$env:THAI_REWRITE_PROVIDER = "openai"
$env:THAI_REWRITE_MODEL = "llama3.2"
$env:THAI_REWRITE_BASE_URL = "http://localhost:11434/v1"
$env:THAI_REWRITE_API_KEY = "ollama"
```

#### Option B — vLLM

Start vLLM's OpenAI-compatible server with a chat/instruct model:

```bash
vllm serve NousResearch/Meta-Llama-3-8B-Instruct --dtype auto --api-key token-abc123
```

Configure this tool to call vLLM:

```bash
export THAI_REWRITE_PROVIDER=openai
export THAI_REWRITE_MODEL=NousResearch/Meta-Llama-3-8B-Instruct
export THAI_REWRITE_BASE_URL=http://localhost:8000/v1
export THAI_REWRITE_API_KEY=token-abc123
```

Windows PowerShell equivalent:

```powershell
$env:THAI_REWRITE_PROVIDER = "openai"
$env:THAI_REWRITE_MODEL = "NousResearch/Meta-Llama-3-8B-Instruct"
$env:THAI_REWRITE_BASE_URL = "http://localhost:8000/v1"
$env:THAI_REWRITE_API_KEY = "token-abc123"
```

#### opencode plugin example

You can also set local LLM options directly in `opencode.jsonc`:

```jsonc
{
  "plugin": [["./opencode-plugin/index.ts", {
    "provider": "openai",
    "model": "llama3.2",
    "baseURL": "http://localhost:11434/v1",
    "command": "th"
  }]]
}
```

When `baseURL` is set to a local OpenAI-compatible server, the same rewrite pipeline is used; only the model endpoint changes.

---

## CLI Flags

| Flag | Short | Description |
|---|---|---|
| `--help` | `-h` | Print help and exit |
| `--dry-run` | | Print the rewritten prompt and exit without running `claude` |
| `--no-fallback` | | Exit with code 1 if preprocessing fails, instead of passing the original prompt through |

---

## Failure Behavior

By default, any preprocessing failure (missing API key, network error, API error) is reported to stderr and the original prompt is passed to `claude` unchanged. Your session continues; you just don't get the rewrite.

```
[thai-rewrite] Configuration error, using original prompt: THAI_REWRITE_API_KEY is required
```

With `--no-fallback`, a preprocessing failure aborts with exit code 1 instead:

```bash
th --no-fallback "สวัสดี"
# th: preprocessing unavailable: THAI_REWRITE_API_KEY is required
# exit 1
```

Non-Thai input is never a failure. It passes through silently regardless of `--no-fallback`.

---

## Development

```bash
# Install dependencies
bun install

# Run tests
bun run test

# Type-check without emitting
bun run typecheck

# Build TypeScript declarations
bun run build

# Build the th CLI bundle only
bun run build:cli

# Build + install th to ~/.local/bin
bun run install:cli

# Watch mode for TypeScript (development)
bun run dev
```

---

## Project Structure

```
oh-my-prompt/
├── opencode-plugin/
│   └── index.ts          # opencode plugin — registers the chat.message hook
├── src/
│   ├── cli/
│   │   └── th.ts         # Claude Code wrapper CLI entry point
│   ├── config/
│   │   └── index.ts      # Config loading from env vars and plugin options
│   ├── preprocessor/     # Thai detection and LLM rewrite logic
│   └── providers/        # Per-provider API client adapters
├── dist/
│   └── th.js             # Built CLI bundle (generated by bun run build:cli)
├── install.sh            # Build + install script for the th CLI
├── opencode.jsonc         # opencode plugin wiring (copy to your project root)
├── package.json
└── tsconfig.json
```

---

## Contributing

1. Fork the repo and create a branch.
2. Make your changes with tests (`bun run test`).
3. Confirm types are clean (`bun run typecheck`).
4. Open a pull request.

---

## License

MIT
