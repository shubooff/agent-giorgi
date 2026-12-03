import type { Project } from "@/lib/schema";

export default {
  kind: "project",
  id: "project-migration",
  title: "Platform migration",
  where: "B2B marketplace · enterprise",
  client: null,
  role: "Solutions architect",
  year: "2024",
  summary:
    "He moved a monolith to services one seam at a time, with a contract agreed for every seam before it was cut.",
  detail:
    "He ran the architecture board across four teams. Every cutover could be reversed, so no step was a big-bang release.",
  figures: [
    { value: "14", label: "services" },
    { value: "0", label: "big-bang cutovers" },
  ],
  tags: [".NET", "contracts", "Docker"],
  sample: true,
} satisfies Project;
