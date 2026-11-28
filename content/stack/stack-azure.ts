export default {
  kind: 'stack',
  id: 'stack-azure',
  name: 'Azure',
  category: 'platform',
  depth: 'working',
  since: '2020',
  note:
    'Where the backend services and queues sat in enterprise work. App services, managed Postgres, service bus; infrastructure read and changed, not owned end to end.',
  clusterIds: ['enterprise-ecommerce'],
  sample: true,
};
