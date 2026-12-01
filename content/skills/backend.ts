import type { Skill } from "@/lib/schema";

export default {
  kind: "skill",
  id: "skill-backend",
  area: "Backend",
  items: [
    { name: ".NET / C#", level: "expert" },
    { name: "Node.js", level: "strong" },
    { name: "PostgreSQL", level: "strong" },
    { name: "Redis", level: "working" },
  ],
  proof: ["project-checkout"],
  sample: true,
} satisfies Skill;
