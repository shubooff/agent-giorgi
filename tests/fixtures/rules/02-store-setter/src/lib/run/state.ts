// Support for this fixture, not a report: the shapes the wrong files above import, so they
// typecheck. Files under src/lib/run/ may import the reducer.
export type RunState = { readonly events: readonly { readonly type: string }[] };
