export default {
  kind: 'stack',
  id: 'stack-vercel-ai-sdk',
  name: 'AI SDK',
  category: 'ai',
  depth: 'working',
  since: '2025',
  note:
    'Streaming, typed tool calls and step limits in the harness. The stream is mapped to a typed event union so the interface never reads provider parts directly.',
  clusterIds: ['ai-harnesses'],
  sample: true,
};
