import type { Role } from "@/lib/schema";

export default {
  kind: "role",
  id: "role-ai-engineer",
  title: "AI engineer",
  period: { from: "2025", to: null },
  scope: "agents, tool use, evals",
  proof: ["project-harness"],
  sample: true,
} satisfies Role;
