import type { Role } from "@/lib/schema";

export default {
  kind: "role",
  id: "role-tech-lead",
  title: "Tech lead",
  period: { from: "2021", to: "2024" },
  scope: "e-commerce, teams of 4–8",
  proof: ["project-checkout"],
  sample: true,
} satisfies Role;
