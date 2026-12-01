// The control for rule 2: the run store is the one file that writes run state with `.setState(`,
// behind its single mutator. This file must produce no report.
declare const runStore: { setState(update: { readonly count: number }): void };

export function apply(event: { readonly type: string }): void {
  runStore.setState({ count: event.type.length });
}
