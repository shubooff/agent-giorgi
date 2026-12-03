import type { Skill } from "@/lib/schema";

export default {
  kind: "skill",
  id: "skill-ai-systems",
  area: "AI systems",
  items: [
    { name: "Claude and tool use", level: "strong" },
    { name: "Evals", level: "working" },
    { name: "Agent UX", level: "strong" },
  ],
  proof: ["project-harness"],
  sample: true,
} satisfies Skill;
