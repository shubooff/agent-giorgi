export default {
  kind: "adr",
  id: "adr-001",
  title: "Tag-based invalidation between the storefront and the commerce backend",
  date: "2024-03-14",
  status: "accepted",
  supersedes: [],
  context:
    "A headless storefront renders catalogue, category and product pages from a commerce backend whose read API is rate-limited and slower than our page budget. Price and availability change through several paths: merchandiser edits, an overnight ERP import, and stock movements from the warehouse. The same pages also show customer-specific values once a visitor signs in — their contract price, their order history, their saved cart. The storefront has to be fast enough to be indexed well and correct enough that a price on a product page is the price at checkout.",
  naive: {
    label: "Naive",
    summary:
      "Cache whole rendered pages for a short time and let them expire. Pick a TTL low enough that nobody notices stale data, and when something must change now, purge everything.",
    bullets: [
      "One TTL per route, tuned by hand until complaints stop.",
      "A full purge after each ERP import, because nobody knows which pages the import touched.",
      "Customer-specific values rendered into the same cached page, keyed by nothing, or by a cookie that multiplies the cache.",
      'Correctness argued from the TTL: "it is at most five minutes old".',
    ],
    cost: "Cheap to build and easy to explain in a design review. Pays for itself with stale prices nobody can account for, a thundering herd after every purge, and a real risk of serving one customer their neighbour's contract price.",
    code: `export async function productPage(sku: string) {
  // One TTL for the whole route, tuned by hand until the complaints stop.
  const page = await cache.get(\`page:\${sku}\`);
  if (page) return page;

  const product = await commerce.getProduct(sku);
  const price = await commerce.getPrice(sku, currentCustomer()?.priceListId);
  const rendered = render(product, price);

  await cache.set(\`page:\${sku}\`, rendered, { ttlSeconds: 300 });
  return rendered;
}

// After the overnight import, nobody knows which pages changed.
export async function onErpImportFinished() {
  await cache.purgeAll();
}`,
  },
  enterprise: {
    label: "Enterprise",
    summary:
      "Cache only what is the same for everyone, tag each cached fetch with the entity ids it read, and invalidate by tag from the events that change those entities. Customer-specific data is never cached: it is requested per request, from a component boundary that is explicitly dynamic.",
    bullets: [
      "Every backend read is tagged with its own ids — product, variant, category, price list — so a single product change invalidates a handful of entries, not a region.",
      "The ERP import and the stock feed publish change events; a webhook route maps each event to tags and revalidates them. Invalidation is driven by the writer, not guessed by the reader.",
      "Signed-in values (contract price, cart, order history) are read inside a dynamic boundary with caching off, and the shared shell around them stays static.",
      "A short stale window with background revalidation absorbs the burst after a bulk import, so a thousand invalidated pages do not become a thousand simultaneous backend reads.",
      "The cache key never contains a session, a cookie or a customer id. If a value depends on who is asking, it is not in the shared cache at all.",
      "Each cached response carries the tags it was built from, so a stale page can be traced to the event that should have invalidated it.",
    ],
    cost: "The writers have to emit change events, which means work in systems that are not the storefront and are often owned by another team. Every new backend read has to declare its tags, and a missed tag is a silently stale page, so the tagging needs a review habit and a test that asserts it.",
    code: `// Shared for everyone, so it is cached — and tagged with what it read.
const getProduct = cached(
  (sku: string) => commerce.getProduct(sku),
  (sku) => ({ tags: [\`product:\${sku}\`, \`catalogue\`] }),
);

export async function ProductPage({ sku }: { sku: string }) {
  const product = await getProduct(sku);
  return (
    <Shell product={product}>
      {/* Depends on who is asking, so it is never in the shared cache. */}
      <Dynamic>
        <ContractPrice sku={sku} />
      </Dynamic>
    </Shell>
  );
}

// The writer drives invalidation: one event, the tags it names, nothing else.
export async function onProductChanged(event: ProductChanged) {
  await revalidateTags([\`product:\${event.sku}\`]);
}`,
  },
  consequences: [
    "Invalidation becomes a contract between the commerce backend and the storefront: the event payloads and the tag naming are versioned and reviewed like an API.",
    "Catalogue pages can be cached for a long time instead of minutes, because they no longer rely on expiry for correctness.",
    "Customer-specific rendering costs a request to the backend every time, which sets a floor on signed-in page latency and has to be budgeted rather than cached away.",
    "A missed tag is the failure mode to watch for. It is invisible until someone reports a wrong price, so the test suite asserts the tag set of each backend read and the import pipeline is checked against a list of entities it touched.",
    "Bulk imports need a rate limit on invalidation, or the revalidation burst becomes the outage the cache was there to prevent.",
  ],
  clusterIds: ["enterprise-ecommerce", "solutions-architecture"],
  tags: ["caching", "invalidation", "headless", "performance", "storefront"],
  sequence: {
    title: "Cache invalidation, writer-driven",
    lanes: ["ERP", "Commerce", "Webhook", "Storefront"],
    steps: [
      { from: 0, to: 1, label: "price import" },
      { from: 1, to: 2, label: "ProductChanged, signed" },
      { from: 2, to: 3, label: "revalidate product:SKU" },
      { from: 3, to: 1, label: "re-read on next request" },
      { from: 1, to: 3, label: "fresh product, tagged again" },
    ],
  },
  codeLanguage: "tsx",
  sample: true,
};
