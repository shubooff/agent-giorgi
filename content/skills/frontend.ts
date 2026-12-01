import type { Skill } from "@/lib/schema";

export default {
  kind: "skill",
  id: "skill-frontend",
  area: "Frontend",
  items: [
    { name: "Next.js / React", level: "strong" },
    { name: "TypeScript", level: "expert" },
  ],
  proof: ["project-checkout"],
  sample: true,
} satisfies Skill;
