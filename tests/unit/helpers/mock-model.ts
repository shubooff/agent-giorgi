import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";

// A scripted model for the live path's tests (S-1): each step is the list of stream parts the
// provider would send for one model call, in AI SDK 7's provider format, so `streamText` itself
// turns them into the `result.stream` parts the adapter reads. Nothing here calls a network.

// The provider's stream part, read off the mock's own type: `@ai-sdk/provider` is not a direct
// dependency, and this keeps it that way.
type StreamResult = Awaited<ReturnType<MockLanguageModelV4["doStream"]>>;
type LanguageModelV4StreamPart =
  StreamResult["stream"] extends ReadableStream<infer Part> ? Part : never;

type Usage = Extract<LanguageModelV4StreamPart, { type: "finish" }>["usage"];

export function usage(input: number, output: number, cacheRead?: number): Usage {
  return {
    inputTokens: { total: input, noCache: undefined, cacheRead, cacheWrite: undefined },
    outputTokens: { total: output, text: output, reasoning: undefined },
  };
}

export function toolStep(
  calls: readonly { readonly id: string; readonly tool: string; readonly input: unknown }[],
  tokens: Usage = usage(100, 20),
): LanguageModelV4StreamPart[] {
  return [
    { type: "stream-start", warnings: [] },
    ...calls.map((call): LanguageModelV4StreamPart => ({
      type: "tool-call",
      toolCallId: call.id,
      toolName: call.tool,
      input: JSON.stringify(call.input),
    })),
    { type: "finish", finishReason: { unified: "tool-calls", raw: "tool_use" }, usage: tokens },
  ];
}

export function textStep(
  text: readonly string[],
  tokens: Usage = usage(300, 40),
  reason: "stop" | "length" | "interrupted" = "stop",
): LanguageModelV4StreamPart[] {
  return [
    { type: "stream-start", warnings: [] },
    { type: "text-start", id: "t1" },
    ...text.map((delta): LanguageModelV4StreamPart => ({ type: "text-delta", id: "t1", delta })),
    { type: "text-end", id: "t1" },
    { type: "finish", finishReason: { unified: reason, raw: reason }, usage: tokens },
  ];
}

export function scriptedModel(steps: readonly LanguageModelV4StreamPart[][]): MockLanguageModelV4 {
  return new MockLanguageModelV4({
    doStream: steps.map((chunks) => ({ stream: simulateReadableStream({ chunks }) })),
  });
}
