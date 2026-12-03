import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { ContextCardState } from "./ContextCardState";

// Spec 02 section 1, spec 07 section 3.2: the seven context cards in the config's order, each with
// its title and its line. ContextCardState writes `data-s` and the line; the server renders each at
// rest.
export function ContextColumn(): ReactNode {
  const { config } = registry;
  return (
    <section className="ctx" data-region="context" aria-label={config.ui.context.label}>
      <div className="col-h type-mono-badge">
        <h2>{config.ui.context.title}</h2>
        <span>{config.ui.context.note}</span>
      </div>
      {config.contextCards.map((card) => (
        <ContextCardState key={card.id} card={card} />
      ))}
    </section>
  );
}
