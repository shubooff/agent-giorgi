// The control for rule 12: a component's props type names no schema, so it is not the rule's.
import type { Closed } from "../../lib/schema/event";

type ClosedCardProps = {
  readonly closed: Closed;
};

export function ClosedCard({ closed }: ClosedCardProps): string {
  return closed.id;
}
