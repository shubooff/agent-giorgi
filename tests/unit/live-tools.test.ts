import { describe, expect, it, vi } from "vitest";
import { createRunLedger, measured } from "@/lib/agent/ledger";
import { registry } from "@/lib/content/registry";
import { ContactDispatchOutputSchema, ToolNameSchema, type ContactDraft } from "@/lib/schema";

// A-4's tool half and spec 04 section 4: the live `contact_dispatch` validates the draft and
// returns it, the tool set is built per request, and the names are the slugs rule 15 asks for.

vi.mock("ai", () => ({
  tool: (definition: unknown) => definition,
  isStepCount: (n: number) => ({ stopAfter: n }),
}));

const DRAFT: ContactDraft = {
  name: "Dana Reed",
  email: "dana@example.com",
  message: "We are hiring a solutions architect and the harness work is why I am writing.",
};

describe("contactDispatch", () => {
  it("returns the validated draft and an approval id, and nothing else", async () => {
    const { contactDispatch } = await import("@/lib/agent/live-tools");
    const output = await contactDispatch(DRAFT);
    expect(ContactDispatchOutputSchema.parse(output)).toEqual(output);
    expect(output.draft).toEqual(DRAFT);
    expect(output.approvalId).toMatch(/^approval-/);
    expect(Object.keys(output).sort()).toEqual(["approvalId", "draft"]);
  });

  it("gives a fresh approval id per call", async () => {
    const { contactDispatch } = await import("@/lib/agent/live-tools");
    const first = await contactDispatch(DRAFT);
    const second = await contactDispatch(DRAFT);
    expect(first.approvalId).not.toBe(second.approvalId);
  });

  it("refuses a draft that is not one, rather than returning a partial", async () => {
    const { contactDispatch } = await import("@/lib/agent/live-tools");
    // The model can send anything; the schema is what stops it reaching the approval card.
    const bad = { ...DRAFT, message: "short" } as unknown as ContactDraft;
    await expect(contactDispatch(bad)).rejects.toThrow();
  });

  it("has no recipient to set and no network to reach", async () => {
    const loaded = await import("@/lib/agent/live-tools");
    const source = loaded.contactDispatch.toString();
    expect(source).not.toContain("fetch");
    expect(source).not.toContain("dispatchContact");
  });
});

describe("liveTools", () => {
  it("registers the four tools that have an implementation, by their slugs", async () => {
    const { liveTools, LIVE_TOOL_NAMES } = await import("@/lib/agent/live-tools");
    const tools = liveTools(createRunLedger());
    expect(Object.keys(tools).sort()).toEqual([...LIVE_TOOL_NAMES].sort());
    for (const name of Object.keys(tools)) {
      expect(ToolNameSchema.safeParse(name).success).toBe(true);
      // Rule 15's second half: a tool name given to the AI SDK is a plain identifier.
      expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });

  it("leaves inspect_github out until A-7 implements it", async () => {
    const { liveTools } = await import("@/lib/agent/live-tools");
    expect(Object.keys(liveTools(createRunLedger()))).not.toContain("inspect_github");
  });

  it("lists the config's own cluster ids in read_memory's description, so none is guessed", async () => {
    const { liveTools } = await import("@/lib/agent/live-tools");
    const tools = liveTools(createRunLedger());
    const read: unknown = tools.read_memory;
    const description =
      typeof read === "object" && read !== null && "description" in read
        ? String((read as { description?: unknown }).description)
        : "";
    for (const cluster of registry.clusters) {
      expect(description).toContain(cluster.id);
    }
  });

  it("builds a fresh set per request, because the ledger is per request (rule 18)", async () => {
    const { liveTools } = await import("@/lib/agent/live-tools");
    expect(liveTools(createRunLedger())).not.toBe(liveTools(createRunLedger()));
  });
});

describe("measured", () => {
  it("records the tool's own time and its output", async () => {
    const ledger = createRunLedger();
    const slow = measured(
      "get_stack",
      async (input: { note: string }) => {
        await new Promise((resolve) => setTimeout(resolve, 12));
        return { echoed: input.note };
      },
      ledger,
    );

    await slow({ note: "a" });
    const entry = ledger.snapshot()[0];
    expect(entry?.tool).toBe("get_stack");
    expect(entry?.durationMs).toBeGreaterThanOrEqual(10);
    expect(entry?.ok === true && entry.output).toEqual({ echoed: "a" });
  });

  it("records a failure with its message and rethrows", async () => {
    const ledger = createRunLedger();
    const failing = measured(
      "search_adrs",
      () => Promise.reject(new Error("the registry was unreachable")),
      ledger,
    );
    await expect(failing({})).rejects.toThrow("the registry was unreachable");
    const entry = ledger.snapshot()[0];
    expect(entry?.ok).toBe(false);
    expect(entry?.ok === false && entry.message).toBe("the registry was unreachable");
  });

  it("hands out one entry per call, in call order, so parallel calls do not share a duration", () => {
    const ledger = createRunLedger();
    ledger.record("read_memory", { cluster: "a" }, {}, 11);
    ledger.record("read_memory", { cluster: "b" }, {}, 22);
    expect(ledger.take("read_memory")?.durationMs).toBe(11);
    expect(ledger.take("read_memory")?.durationMs).toBe(22);
    expect(ledger.take("read_memory")).toBeNull();
  });
});
