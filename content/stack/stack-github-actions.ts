export default {
  kind: 'stack',
  id: 'stack-github-actions',
  name: 'GitHub Actions',
  category: 'tooling',
  depth: 'production',
  since: '2021',
  note:
    'Checks that have to pass before a branch merges: types, lint, unit, contract suites and content validation. A red check is a blocked merge, not a notification.',
  clusterIds: ['solutions-architecture'],
  sample: true,
};
