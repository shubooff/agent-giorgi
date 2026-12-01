import type { Project } from "@/lib/schema";

export default {
  kind: "project",
  id: "project-harness",
  title: "Scored agent harness",
  where: "Internal tooling · AI",
  client: null,
  role: "Architect and builder",
  year: "2025",
  summary:
    "An agent whose answers are checked before anyone sees them, and whose every write waits for a human.",
  detail:
    "Tool contracts are validated at the boundary, each answer is scored by four checks, and every run is recorded so it can be replayed.",
  figures: [
    { value: "4", label: "checks per answer" },
    { value: "1", label: "human gate" },
  ],
  tags: ["Claude", "AI SDK", "TypeScript"],
  sample: true,
} satisfies Project;
