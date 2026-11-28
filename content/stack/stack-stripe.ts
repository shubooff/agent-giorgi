export default {
  kind: 'stack',
  id: 'stack-stripe',
  name: 'Stripe',
  category: 'commerce',
  depth: 'working',
  since: '2022',
  note:
    'Payment authorisation and capture, with idempotency keys passed through from the checkout intent so a retried request cannot become a second charge.',
  clusterIds: ['enterprise-ecommerce'],
  sample: true,
};
