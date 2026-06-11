# Draft: Thai Prompt Preprocessor Plugin

## Requirements (confirmed)
- User wants a plugin/integration for **opencode** and **Claude CLI**.
- Goal feature: convert Thai-language prompts into a more human-readable prompt using an **LLM API** before the main process handles the prompt.
- Claude target: **Both** Anthropic Claude Code and a generic/fallback Claude CLI wrapper approach should be considered.
- Conversion style: **English rewrite** — Thai prompt should become a clearer structured English prompt before handoff.
- Trigger mode: **Command/flag** — preprocessing should run only when explicitly requested, not automatically for every prompt.
- LLM provider: **Configurable** — provider/model/base URL/API key should be controlled through config/env rather than hardcoded.
- Failure behavior: **Pass original** — if preprocessing fails, warn and continue with the original Thai prompt.
- Command naming preference: **Short names** — prefer concise commands/flags such as `/th` or equivalent if host constraints allow.
- Secrets/config preference: **Host config** — use opencode/Claude configuration mechanisms wherever supported; avoid hardcoding secrets.
- Usage mode: **Both interactive and non-interactive** — plan should support day-to-day terminal use and scriptable command/piping workflows where possible.

## Technical Decisions
- Final host-specific approach is pending background research into opencode and Claude CLI extension APIs.
- Preprocessor should support configurable LLM providers rather than a single vendor hardcode.
- The default preprocessor output target is clear English rewritten prompt text.
- The execution trigger should be explicit command/flag invocation.
- The graceful fallback strategy is warning + original prompt passthrough.
- Command names should be concise, but final names must obey each host tool's extension constraints discovered during research.
- Configuration should prefer host-native config surfaces, with secure secret handling.
- Planning-only mode: Prometheus will create a work plan; implementation will be handled later by `/start-work`.

## Research Findings
- SDD framework detection: no `openspec/`, `.specify/`, or `_bmad/` files were found in the current workspace scan.
- Repository scan in main session showed the current workspace directory has no visible entries; background explore agent is verifying this and looking for hidden/config patterns.
- Background research launched for opencode plugin APIs, Claude CLI/Claude Code extension hooks, and test infrastructure.

## Open Questions
- Confirm exact command names only if host constraints make `/th` or short flags impractical.
- Should secrets/API keys be read from environment variables only, opencode config, Claude config, or both?
- Should the plan include automated tests if test infrastructure exists, set up tests if it does not, or rely on agent-executed QA only?

## Scope Boundaries
- INCLUDE: planning a prompt preprocessing integration for opencode.
- INCLUDE: planning a prompt preprocessing integration or closest supported workflow for Claude CLI/Claude Code.
- INCLUDE: LLM API call, Thai detection/handling, failure behavior, config/secrets handling, and verification strategy.
- EXCLUDE: writing implementation code in this session.
- EXCLUDE: creating non-markdown files in this session.
