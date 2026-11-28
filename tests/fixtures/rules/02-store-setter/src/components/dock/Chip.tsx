// Deliberately wrong (rule 2): a component writing graph state past the one mutator. It typechecks
// on purpose — the fixture has to be code the compiler accepts, so that what rejects it is the rule.
import { useGraphStoreApi } from "@/lib/graph/store";

export function Chip(): null {
  const store = useGraphStoreApi();
  store.setState((previous) => previous);
  return null;
}
