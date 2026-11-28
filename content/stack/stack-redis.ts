export default {
  kind: 'stack',
  id: 'stack-redis',
  name: 'Redis',
  category: 'data',
  depth: 'working',
  since: '2021',
  note:
    'Shared cache and short-lived locks. Used for things that are the same for everyone; never for a value that depends on who is asking.',
  clusterIds: ['enterprise-ecommerce'],
  sample: true,
};
