# Learnings — thai-prompt-preprocessor

## [2026-06-12] Research Phase

### opencode Plugin API
- Plugin is a TypeScript file exported as default function: `export default async function(input: PluginInput, options?: PluginOptions): Promise<Hooks>`
- Hook `chat.message` fires before user message is saved and before model payload is built — can mutate message content
- Hook `experimental.chat.messages.transform` fires immediately before `MessageV2.toModelMessagesEffect()` — closest pre-model interception
- Plugin dirs: `.opencode/plugins/` (project-local) or `~/.config/opencode/plugins/` (global)
- Config: `opencode.json` or `opencode.jsonc` in project root or `~/.config/opencode/`
- npm plugins: set `"plugin": ["pkg-name"]` in opencode.json; local deps go in `.opencode/package.json`
- Load order: global config -> project config -> global plugins -> project plugins
- Permissions: default permissive; use `permission` key to force `ask`/`deny`
- Plugin can use `$` (shell), `client`, `project`, `directory`, `worktree`, `serverUrl`

### Claude Code Extension Mechanism
- `UserPromptSubmit` hook fires BEFORE Claude processes the prompt
- BUT: it CANNOT replace/mutate the prompt text — only adds `additionalContext` (injected as system reminder), blocks, or renames session
- True prompt mutation for Claude Code requires an EXTERNAL WRAPPER/LAUNCHER approach
- Hook config: `~/.claude/settings.json`, `.claude/settings.json`, `.claude/settings.local.json`
- Plugin packaging: `.claude-plugin/plugin.json` with `skills/`, `commands/`, `agents/`, `hooks/`, `.mcp.json`

### Architecture Decision
- **opencode**: Native plugin using `chat.message` hook — TRUE prompt rewrite supported
- **Claude Code**: External wrapper script (`th` or `th-claude`) that preprocesses Thai then calls `claude` — because UserPromptSubmit cannot mutate prompt text

### Config/Secrets Strategy
- Secrets (API keys) via environment variables only — never hardcoded
- Provider/model/baseURL configurable via opencode.json plugin options or env vars

### Trigger Mode
- Short command/flag names preferred (e.g., `/th` for opencode, `th` wrapper for Claude Code)
- NOT automatic — user must explicitly invoke

### Failure Behavior
- Warn to stderr + pass original Thai prompt through unchanged
- Never block the main process on preprocessing failure

### Test Infrastructure
- Workspace is greenfield — NO existing package.json, test runner, or CI
- Plan must include test setup (Bun + vitest recommended for TypeScript plugin)