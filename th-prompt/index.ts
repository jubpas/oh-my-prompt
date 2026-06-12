/**
 * opencode plugin: Thai -> English prompt preprocessor.
 *
 * Hooks opencode's `chat.message` lifecycle so that, when the user opts in with
 * the `/th` command, Thai prompt text is rewritten to English via the
 * configured LLM provider *before* the model sees it. Opt-in is explicit and
 * per message:
 *
 *   "/th <thai text>"  -> strip "/th ", rewrite the remainder, send English
 *   "/th"              -> arm one-shot rewriting for the *next* message
 *
 * Anything without the trigger flows through untouched. Configuration and
 * secrets are resolved by {@link loadConfig} (opencode plugin options merged
 * over environment variables); a missing API key disables rewriting (warn once,
 * pass through) and never breaks the chat.
 *
 * opencode loads this file directly with Bun, so the `../src/**.js` specifiers
 * resolve to the TypeScript sources at both type-check and runtime (Bun and
 * TypeScript NodeNext both map a `.js` import to its `.ts` sibling).
 */

import { loadConfig, type Config } from "../src/config/index.js";
import { preprocessPrompt } from "../src/preprocessor/index.js";

/* ------------------------------------------------------------------------- *
 * Inline opencode plugin types.
 *
 * We deliberately avoid depending on `@opencode-ai/plugin`; these minimal,
 * structural definitions mirror the runtime shapes opencode passes in. The
 * index signatures keep them forward-compatible with extra fields without
 * resorting to `any`.
 * ------------------------------------------------------------------------- */

/** A single message part. Text parts carry the prompt in `text`. */
interface MessagePart {
  type: string;
  text?: string;
  [key: string]: unknown;
}

/** Metadata for the `chat.message` hook (only `sessionID` is relied upon). */
interface ChatMessageInput {
  sessionID?: string;
  [key: string]: unknown;
}

/** Mutable output for the `chat.message` hook; `parts` is edited in place. */
interface ChatMessageOutput {
  parts?: MessagePart[];
  [key: string]: unknown;
}

/** The subset of opencode hooks this plugin registers. */
interface Hooks {
  "chat.message"?: (
    input: ChatMessageInput,
    output: ChatMessageOutput,
  ) => Promise<void>;
}

/** Startup context opencode passes to the plugin factory (unused here). */
interface PluginInput {
  directory?: string;
  worktree?: string;
  serverUrl?: string;
  [key: string]: unknown;
}

/** Narrow a part to one that carries usable text. */
function isTextPart(part: MessagePart): part is MessagePart & { text: string } {
  return part.type === "text" && typeof part.text === "string";
}

/**
 * Plugin factory. opencode invokes every exported function (including the
 * default export) with its {@link PluginInput}; the optional second argument
 * carries the plugin options declared in `opencode.json`.
 *
 * @param _input  opencode startup context (unused).
 * @param options Plugin options from `opencode.json`, layered over env vars.
 * @returns The hooks opencode should wire up.
 */
export default async function thaiPromptPreprocessorPlugin(
  _input: PluginInput,
  options?: Record<string, unknown>,
): Promise<Hooks> {
  // Resolve configuration once at startup. A missing API key (or any other
  // config error) disables rewriting for the whole session: warn once here and
  // let every message pass through untouched below.
  let config: Config | null = null;
  try {
    // `options` is `Record<string, unknown>`; `loadConfig` validates and
    // narrows each field, so the cast to `Partial<Config>` is safe here.
    config = loadConfig((options ?? {}) as Partial<Config>);
  } catch (error) {
    console.warn(
      `[thai-rewrite] Disabled - ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  // The opt-in trigger, e.g. "/th" (command is configurable; defaults to "th").
  const trigger = `/${config?.command ?? "th"}`;

  // Sessions that issued a bare "/th" and want their *next* message rewritten.
  const armedSessions = new Set<string>();

  return {
    "chat.message": async (input, output) => {
      try {
        const parts = output?.parts;
        if (!Array.isArray(parts) || parts.length === 0) return;

        const sessionID =
          typeof input?.sessionID === "string" ? input.sessionID : undefined;
        const wasArmed = sessionID ? armedSessions.has(sessionID) : false;
        let armNext = false;

        for (const part of parts) {
          if (!isTextPart(part)) continue;

          const trimmed = part.text.trimStart();

          // Bare "/th" arms the *next* message; leave this part untouched.
          if (trimmed === trigger) {
            armNext = true;
            continue;
          }

          // Decide whether this part should be rewritten, and on what text.
          let source: string | null = null;
          const afterTrigger = trimmed.startsWith(trigger)
            ? trimmed.charAt(trigger.length)
            : "";
          if (afterTrigger !== "" && /\s/.test(afterTrigger)) {
            // Inline form "/th <text>": rewrite only the remainder.
            source = trimmed.slice(trigger.length).trimStart();
          } else if (wasArmed) {
            // Armed by a previous bare "/th": rewrite the whole part.
            source = part.text;
          }

          if (source === null) continue;

          if (!config) {
            // Cannot rewrite, but still strip the trigger so the model never
            // sees a literal "/th".
            part.text = source;
            continue;
          }

          // `preprocessPrompt` never throws: non-Thai input and rewrite
          // failures both come back as the original text.
          const { rewritten } = await preprocessPrompt(source, config);
          part.text = rewritten;
        }

        // Consume any prior arm, then (re)arm if a bare "/th" was seen.
        if (sessionID) {
          if (wasArmed) armedSessions.delete(sessionID);
          if (armNext) armedSessions.add(sessionID);
        }
      } catch (error) {
        // Preprocessing must never block or break the chat.
        console.warn(
          `[thai-rewrite] chat.message hook error (ignored): ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    },
  };
}
