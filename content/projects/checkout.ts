import type { Project } from "@/lib/schema";

export default {
  kind: "project",
  id: "project-checkout",
  title: "Checkout rebuild",
  where: "European retailer · e-commerce",
  client: null,
  role: "Tech lead",
  year: "2022",
  summary:
    "Checkout kept failing on sale days. He rebuilt order placement so that a retry can never charge a customer twice.",
  detail:
    "He led six engineers. Every order attempt carries an idempotency key, a queue sits in front of payment, and the new path was load-tested at ten times the previous peak.",
  figures: [
    { value: "10×", label: "peak load" },
    { value: "0", label: "double orders" },
  ],
  tags: ["Next.js", ".NET", "PostgreSQL", "Redis"],
  sample: true,
} satisfies Project;
