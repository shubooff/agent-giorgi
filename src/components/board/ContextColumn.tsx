import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { contextCard } from "@/lib/run/selectors";
import { initialState } from "@/lib/run/state";

// Spec 02 section 1, spec 07 section 3.2: the seven context cards in the config's order, each with
// its title and its idle line. ContextCardState (U-5) writes `data-s` and the line during a run.
export function ContextColumn(): ReactNode {
  const { config } = registry;
  const state = initialState();
  return (
    <section className="ctx" data-region="context" aria-label={config.ui.context.label}>
      <div className="col-h type-mono-badge">
        <span>{config.ui.context.title}</span>
        <span>{config.ui.context.note}</span>
      </div>
      {config.contextCards.map((card) => {
        const view = contextCard(state, card.id, config);
        return (
          <div className="node cx" key={card.id} data-context={card.id} data-s={view.s}>
            <b className="type-label">{card.title}</b>
            <span className="type-mono-telemetry" data-part="card-line">
              {view.line}
            </span>
          </div>
        );
      })}
    </section>
  );
}
