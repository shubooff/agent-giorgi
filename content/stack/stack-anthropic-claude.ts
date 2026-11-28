export default {
  kind: 'stack',
  id: 'stack-anthropic-claude',
  name: 'Claude models',
  category: 'ai',
  depth: 'production',
  since: '2024',
  note:
    'The model tier behind agent harnesses and coding workflows. Model choice is a config value, because the right tier for retrieval and summarising is not the right tier for everything.',
  clusterIds: ['ai-harnesses'],
  sample: true,
};
