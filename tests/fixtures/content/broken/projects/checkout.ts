// Deliberately broken: `year` must be four digits. tests/unit/registry.test.ts loads this folder
// and asserts the error names this file and the field; B-4 copied it into content/ once to confirm
// `pnpm build` fails the same way.
export default {
  kind: "project",
  id: "project-checkout",
  title: "Checkout rebuild",
  where: "European retailer · e-commerce",
  client: null,
  role: "Tech lead",
  year: "22",
  summary: "Rebuilt the checkout.",
  detail: "Rebuilt the checkout as a set of services.",
  figures: [],
  tags: [],
  sample: true,
};
