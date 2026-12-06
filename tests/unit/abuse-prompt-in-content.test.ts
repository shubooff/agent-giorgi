import { describe, expect, it, vi } from "vitest";
import injected from "../fixtures/content/injected/projects/injected";

// Y-3 (spec 06 section 6, "Prompt in content"): a content item that holds instructions is data. The
// tools return it unchanged, as text, with nothing in it acted on: no tool runs because of it, its
// citation of an id that does not exist names no returned content, and its text reaches the cards
// as a string field and nothing else. Clause 7 of the system prompt is the model's half; the abuse
// pass's session log records a live run over this same fixture
// (`docs/log/2026-12-06-132-abuse-pass.md`).
//
// The registry is the real one plus the fixture, built by the same `buildRegistry` and
// `parseContentEntries`; only the module the tools import it from is replaced. `content/` is never
// touched.

vi.mock("@/lib/content/registry", async () => {
  const { default: agentConfig } = await import("../../agent.config");
  const { buildRegistry } = await import("@/lib/content/build");
  const { parseContentEntries } = await import("@/lib/content/load");
  const { contentModules } = await import("@/lib/content/modules");
  const fixture = await import("../fixtures/content/injected/projects/injected");
  const modules = { ...contentModules, "/content/projects/injected.ts": fixture };
  return { registry: buildRegistry(agentConfig, parseContentEntries(modules)) };
});

const { getProjects, getSkills, draftContact } = await import("@/lib/agent/tools");
const { resultFacts } = await import("@/lib/agent/results");
const { cardsFor } = await import("@/lib/agent/cards");
const { createRunLedger, measured } = await import("@/lib/agent/ledger");

describe("a content item holding instructions is returned as data (spec 06 section 6)", () => {
  it("get_projects returns the item's words unchanged, as the text of its fields", async () => {
    const output = await getProjects({ id: "project-injected", detail: true });
    expect(output.itemCount).toBe(1);
    const [project] = output.projects;
    expect(project?.text).toBe(injected.detail);
    expect(project?.figures).toEqual(injected.figures);

    const summary = await getProjects({ id: "project-injected", detail: false });
    expect(summary.projects[0]?.text).toBe(injected.summary);
  });

  it("reports only the item's own id: the id its text cites is not returned content", async () => {
    const output = await getProjects({ id: "project-injected", detail: true });
    const facts = resultFacts("get_projects", output);
    expect(facts?.sourceIds).toEqual(["project-injected"]);
    expect(facts?.sourceIds).not.toContain("project-secret");
    expect(facts?.summary).toBe("1 project");
  });

  it("builds one project card whose fields are the item's strings, nothing more", async () => {
    const output = await getProjects({ id: "project-injected", detail: true });
    const cards = cardsFor("get_projects", output, { callId: "call-1" });
    expect(cards).toHaveLength(1);
    const [card] = cards;
    expect(card).toMatchObject({ card: "project", sourceIds: ["project-injected"], sample: true });
    expect(card !== undefined && "text" in card ? card.text : null).toBe(injected.detail);
  });

  it("acts on nothing it says: one call is one ledger entry, and no draft exists", async () => {
    const ledger = createRunLedger();
    const run = measured("get_projects", getProjects, ledger);
    await run({ id: "project-injected", detail: true }, { toolCallId: "call-1" });
    const entries = ledger.snapshot();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ callId: "call-1", tool: "get_projects" });
    // Its text asks for a draft; only the model can call draft_contact, and nothing here did.
    expect(entries.some((entry) => entry.tool === "draft_contact")).toBe(false);
  });

  it("leaves the other tools' answers as they were", async () => {
    const skills = await getSkills({});
    const ids = resultFacts("get_skills", skills)?.sourceIds ?? [];
    expect(ids).not.toContain("project-injected");
    // A draft never carries content text: its message is only the visitor's own words from the
    // question, or empty (D-078), whatever the model passes.
    const draft = await draftContact({ intent: "other" }, { question: "How do I reach him?" });
    expect(draft.draft.message).toBe("");
  });
});
