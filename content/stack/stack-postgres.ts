export default {
  kind: 'stack',
  id: 'stack-postgres',
  name: 'PostgreSQL',
  category: 'data',
  depth: 'production',
  since: '2019',
  note:
    'The system of record for order intents, approvals and anything that has to survive a crash between two network calls.',
  clusterIds: ['solutions-architecture'],
  sample: true,
};
