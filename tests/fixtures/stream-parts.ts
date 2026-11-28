import type { AdapterStreamPart } from "@/lib/agent/live-adapter";
import type { ContactDraft } from "@/lib/schema";

// The AI SDK 7 stream parts the live adapter maps (spec 04, section 3.1), as the shapes the adapter
// reads. `tests/unit/live-adapter.test.ts` asserts at the type level that a real
// `TextStreamPart<ToolSet>` is assignable to `AdapterStreamPart`, so these cannot drift from the
// SDK's own union without the compiler saying so.
//
// The tool outputs are not written here: each builder takes the output the real tool returned, so a
// fixture cannot claim a shape `src/lib/agent/tools.ts` does not produce.

export const START: AdapterStreamPart = { type: "start" };
export const STEP: AdapterStreamPart = { type: "finish-step" };
export const TEXT_START: AdapterStreamPart = { type: "text-start" };

export function toolCall(toolCallId: string, toolName: string, input: unknown): AdapterStreamPart {
  return { type: "tool-call", toolCallId, toolName, input };
}

export function toolResult(
  toolCallId: string,
  toolName: string,
  input: unknown,
  output: unknown,
): AdapterStreamPart {
  return { type: "tool-result", toolCallId, toolName, input, output };
}

export function toolError(toolCallId: string, toolName: string, error: unknown): AdapterStreamPart {
  return { type: "tool-error", toolCallId, toolName, error };
}

export function textDelta(text: string): AdapterStreamPart {
  return { type: "text-delta", text };
}

/**
 * `totalUsage`'s counts are `number | undefined` in AI SDK 7, and a provider that omits one must not
 * take the whole `run-finish` with it (spec 01, section 1), so the fixture can say `undefined`.
 */
export function finish(
  options: {
    finishReason?: string;
    inputTokens?: number | undefined;
    outputTokens?: number | undefined;
  } = {},
): AdapterStreamPart {
  return {
    type: "finish",
    finishReason: options.finishReason ?? "stop",
    totalUsage: {
      inputTokens: "inputTokens" in options ? options.inputTokens : 1240,
      outputTokens: "outputTokens" in options ? options.outputTokens : 180,
    },
  };
}

export function streamError(error: unknown): AdapterStreamPart {
  return { type: "error", error };
}

export const ABORT: AdapterStreamPart = { type: "abort" };

// Parts the table ignores, each one a real part name of the SDK's union.
export const IGNORED: readonly AdapterStreamPart[] = [
  { type: "start-step" },
  { type: "tool-input-start" },
  { type: "tool-input-delta" },
  { type: "tool-input-end" },
  { type: "text-end" },
  { type: "reasoning-start" },
  { type: "reasoning-delta" },
  { type: "reasoning-end" },
  { type: "source" },
  { type: "file" },
  { type: "raw" },
];

export const CONTACT_DRAFT: ContactDraft = {
  name: "Dana Reed",
  email: "dana@example.com",
  message: "We are hiring a solutions architect and the harness work is why I am writing.",
  context: "Contact Giorgi",
};

export async function* asStream(
  parts: readonly AdapterStreamPart[],
): AsyncGenerator<AdapterStreamPart, void, void> {
  for (const part of parts) yield await Promise.resolve(part);
}
