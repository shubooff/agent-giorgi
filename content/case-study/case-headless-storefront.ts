export default {
  kind: "case-study",
  id: "case-headless-storefront",
  title: "Headless storefront migration off a monolithic commerce platform",
  period: { from: "2023-01-09", to: "2024-11-29" },
  role: "Solutions architect, and hands-on lead for the storefront and the integration layer",
  client: null,
  problem:
    "A B2B and B2C commerce platform ran as one monolith: templates, business logic, catalogue and the admin interface in a single deployable. Every front-end change waited for the platform release train, template changes could break checkout, and the customer-specific pricing that the B2B side depends on had grown into template logic nobody wanted to touch. The brief was to move the customer-facing storefront to its own stack without a replatforming programme — the commerce backend, the ERP integration and the order history had to keep working throughout, and the migration had to be reversible at any point.",
  approach: [
    "Mapped the monolith by read and write paths rather than by module, and separated the pages that are the same for every visitor from the ones that depend on who is asking. That split became the caching strategy and, later, the deployment boundary.",
    "Put an integration layer in front of the commerce backend that owns the tagging of every read, so the storefront never calls the backend directly and cache invalidation has one implementation to get right.",
    "Adopted tag-based invalidation driven by backend change events, and made it a rule that no customer-specific value is ever cached — contract prices, carts and order history are read inside dynamic boundaries [adr-001].",
    "Migrated route by route behind a reverse proxy, with the monolith as the default and an explicit list of paths served by the new storefront. Every step was one path, shippable and revertible in a deployment, which kept the programme out of long-lived branches.",
    "Moved checkout last and rebuilt order placement around an idempotency key per checkout intent, with payments never retried on an unknown outcome [adr-002].",
    "Built the test layer around the two things that actually break: a browser suite over the migrated journeys at mobile and desktop, and a contract suite asserting the tag set of every backend read so a missed tag fails in CI rather than as a stale price.",
    "Wrote the decision records as the work went, so the next team could see why a boundary is where it is and not relitigate it.",
  ],
  outcome: [
    {
      label: "Deployment coupling",
      value: "Storefront releases no longer wait for the commerce platform release train",
    },
    {
      label: "Migration shape",
      value: "Route by route behind a proxy; every step revertible in one deployment",
    },
    {
      label: "Cache correctness",
      value: "Stale prices traceable to a missing tag, instead of argued about as a TTL",
    },
    {
      label: "Customer-specific data",
      value: "Never in a shared cache, enforced by the integration layer rather than by convention",
    },
    {
      label: "Checkout duplicates",
      value: "Double charges became a reconciled, countable state rather than a support anecdote",
    },
    {
      label: "What was not solved",
      value:
        "Signed-in page latency is bounded by a backend read per request and remains a budget, not a win",
    },
  ],
  stackIds: [
    "stack-nextjs",
    "stack-react",
    "stack-typescript",
    "stack-commercetools",
    "stack-vercel",
    "stack-postgres",
    "stack-redis",
    "stack-playwright",
  ],
  clusterIds: ["enterprise-ecommerce", "solutions-architecture"],
  sample: true,
};
