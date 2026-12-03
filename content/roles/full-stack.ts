import type { Role } from "@/lib/schema";

export default {
  kind: "role",
  id: "role-full-stack",
  title: "Senior full-stack developer",
  period: { from: "2016", to: "2021" },
  scope: ".NET and React products",
  proof: ["project-checkout"],
  sample: true,
} satisfies Role;
