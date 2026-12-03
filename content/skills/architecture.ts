import type { Skill } from "@/lib/schema";

export default {
  kind: "skill",
  id: "skill-architecture",
  area: "Architecture",
  items: [
    { name: "System design", level: "expert" },
    { name: "Service contracts", level: "expert" },
    { name: "Migrations", level: "strong" },
  ],
  proof: ["project-migration", "project-checkout"],
  sample: true,
} satisfies Skill;
