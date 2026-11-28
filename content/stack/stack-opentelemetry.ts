export default {
  kind: 'stack',
  id: 'stack-opentelemetry',
  name: 'OpenTelemetry',
  category: 'tooling',
  depth: 'working',
  since: '2023',
  note:
    'Traces and spans across storefront, integration layer and backend, so a slow page names the call that was slow instead of inviting a guess.',
  clusterIds: ['solutions-architecture'],
  sample: true,
};
