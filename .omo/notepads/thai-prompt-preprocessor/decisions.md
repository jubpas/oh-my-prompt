# Decisions — thai-prompt-preprocessor

## [2026-06-12] Architecture
- opencode: native plugin via chat.message hook (true prompt rewrite)
- Claude Code: external wrapper script `th` (cannot mutate prompt via hooks)
- Provider: configurable via env/config, not hardcoded
- Trigger: explicit command/flag only (short names)
- Failure: warn to stderr + passthrough original prompt
- Test setup: Bun + vitest from scratch (greenfield)