import type { Skill } from "@/lib/schema";

export default {
  kind: "skill",
  id: "skill-platform",
  area: "Platform",
  items: [
    { name: "Docker", level: "strong" },
    { name: "Vercel", level: "strong" },
    { name: ".NET Aspire", level: "learning" },
  ],
  proof: ["project-migration"],
  sample: true,
} satisfies Skill;
