export default {
  kind: 'stack',
  id: 'stack-nextjs',
  name: 'Next.js',
  category: 'framework',
  depth: 'production',
  since: '2021',
  note:
    'Server-rendered storefronts and this site. Chosen for the caching and revalidation model as much as for rendering; tag-based invalidation is the reason it fits commerce.',
  clusterIds: ['enterprise-ecommerce'],
  sample: true,
};
