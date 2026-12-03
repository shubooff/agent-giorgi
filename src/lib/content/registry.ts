import agentConfig from "../../../agent.config";
import { buildRegistry, type Registry } from "@/lib/content/build";
import { parseContentEntries } from "@/lib/content/load";
import { contentModules } from "@/lib/content/modules";

export type { ContentEntry, Registry } from "@/lib/content/build";
export { buildRegistry } from "@/lib/content/build";

// A module-level constant, so a bad config or content file fails `pnpm build` rather than a
// request (rule 20). buildRegistry lives in build.ts because scripts/check-content.mjs runs it
// under plain Node, which has no `import.meta.glob`.
export const registry: Registry = buildRegistry(agentConfig, parseContentEntries(contentModules));
