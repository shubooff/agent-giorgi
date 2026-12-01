import type { Trace } from "@/lib/schema";
import type { Registry } from "@/lib/content/build";

// The checks TraceSchema cannot make, because src/lib/schema/ must not import the config (spec 01
// section 1.6): the query is featured, every tool is configured and built, and every cited id is
// in the current registry. The last one is what catches a trace gone stale after a content edit.
// tests/unit/traces.test.ts and scripts/check-content.mjs both call this, so neither restates it.
export function traceProblems(trace: Trace, registry: Registry): readonly string[] {
  const problems: string[] = [];
  if (!registry.featured.some((query) => query.id === trace.queryId)) {
    problems.push(`queryId '${trace.queryId}' is not a featured query`);
  }
  for (const event of trace.events) {
    const at = `event ${event.seq} (${event.type})`;
    if ("tool" in event) {
      const tool = registry.tools.find((candidate) => candidate.name === event.tool);
      if (tool === undefined || tool.status !== "built") {
        problems.push(`${at}: tool '${event.tool}' is not a configured, built tool`);
      }
    }
    const cited =
      event.type === "tool-result"
        ? event.sourceIds
        : event.type === "block"
          ? event.block.sourceIds
          : [];
    for (const id of cited) {
      if (registry.byId(id) === undefined) {
        problems.push(`${at}: sourceIds names '${id}', which is not in the content`);
      }
    }
  }
  return problems;
}
