import type { Role } from "@/lib/schema";

export default {
  kind: "role",
  id: "role-solutions-architect",
  title: "Solutions architect",
  period: { from: "2024", to: null },
  scope: "enterprise platforms",
  proof: ["project-migration"],
  sample: true,
} satisfies Role;
