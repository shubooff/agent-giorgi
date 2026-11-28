export default {
  kind: 'adr',
  id: 'adr-002',
  title: 'Idempotent order placement, and never retrying a payment with an unknown outcome',
  date: '2024-09-02',
  status: 'accepted',
  supersedes: [],
  context:
    'Checkout spans three systems that fail independently: the storefront, the commerce backend that owns the order, and a payment service provider. The call that authorises a payment can time out after the provider has already taken the money, so a timeout is not an answer — it means the outcome is unknown. Visitors double-click, retry on a dead connection, and reload the confirmation page. Mobile networks drop the response, not the request. Whatever we build has to be safe when the same intent arrives several times, and safe when we never learn what happened to a payment.',
  naive: {
    label: 'Naive',
    summary:
      'Place the order in one request. If the payment call fails or times out, retry it a couple of times with a short backoff, and show an error if the retries are exhausted. Disable the submit button in the browser so the visitor cannot send it twice.',
    bullets: [
      'A disabled button as the duplicate-submission control, which a reload or a second tab defeats.',
      'Blind retries on timeout, as though a timeout meant the request never arrived.',
      'Order and payment written in one transaction that spans a network call the database cannot roll back.',
      'Reconciliation left to whoever reads the provider dashboard the next morning.',
    ],
    cost:
      'Fewer moving parts and a single happy path to test. Pays for itself in double charges, orders paid for but never created, and a finance team reconciling by hand — the one failure mode that costs trust rather than latency.',
  },
  enterprise: {
    label: 'Enterprise',
    summary:
      'The client mints an idempotency key for one checkout intent and sends it with every attempt. The server records the intent before it talks to the provider, uses that key as the provider\'s idempotency key too, and treats a timeout as unknown: it never retries the charge, it asks the provider what happened.',
    bullets: [
      'One idempotency key per checkout intent, generated when the cart is confirmed and reused on every retry; the order endpoint returns the same order for the same key instead of creating a second one.',
      'The intent is persisted before the authorisation call, so a crash between the two leaves a record to reconcile rather than nothing at all.',
      'The same key is passed to the payment provider, so a retried HTTP request cannot become a second authorisation on their side either.',
      'An unknown outcome moves the intent to a pending state and schedules a status query against the provider. The visitor sees "we are confirming your payment", which is true, instead of an error that invites them to pay again.',
      'Order creation and payment capture are separate steps joined by the intent record, and a reconciliation job walks pending intents until each one is resolved or expired.',
      'Every state change on the intent is appended with its provider reference, so support can answer "was I charged?" without opening the provider dashboard.',
    ],
    cost:
      'More states to hold and explain: a pending order that is neither paid nor failed is a real state the interface, the support process and the warehouse integration all have to understand. The reconciliation job is code that only ever runs for edge cases, and it still needs tests, alerts and an owner.',
  },
  consequences: [
    'The checkout API is explicitly idempotent for a given key, which has to be documented and tested, including the case where the same key arrives with a different cart — that is a conflict, not a replay.',
    '"Payment pending" becomes a first-class order state across the storefront, the backoffice and the fulfilment integration, which is work in systems beyond checkout.',
    'No retry is ever issued against an authorisation whose outcome is unknown. Where a retry would have been, there is a status query instead.',
    'Orphan intents — money taken, no order — become visible and countable instead of anecdotal, so the number of them is something a team can drive down.',
    'Idempotency keys have to expire, and the expiry window has to outlive the visitor\'s patience and the provider\'s own retry window, or a late retry creates the duplicate the key was there to prevent.',
  ],
  clusterIds: ['enterprise-ecommerce', 'solutions-architecture'],
  tags: ['checkout', 'payments', 'idempotency', 'reliability', 'integration'],
  sample: true,
};
