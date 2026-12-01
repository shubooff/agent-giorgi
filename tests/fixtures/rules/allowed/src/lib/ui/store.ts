// The control for rule 2's UI store: components write it directly, so `.setState(` is allowed, and
// it imports nothing from src/lib/run/ and no event schema. This file must produce no report.
declare const uiStore: { setState(update: { readonly drawerOpen: boolean }): void };

export function openDrawer(): void {
  uiStore.setState({ drawerOpen: true });
}
