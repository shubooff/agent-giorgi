import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { gateCard } from "@/lib/run/selectors";
import { initialState } from "@/lib/run/state";

// Spec 02 section 1, spec 07 section 3.4: the input gate at rest, docked under the ask box. Its
// checks stay in the accessible tree at every width (spec 02 section 3.4). GateState (U-5) writes
// `data-s`, each check's `data-pass` and the verdict.
export function GateCard(): ReactNode {
  const { gate } = registry.config;
  const view = gateCard(initialState());
  return (
    <div
      className="node gate"
      data-region="gate"
      role="group"
      aria-label={gate.label}
      data-s={view.s}
    >
      <span className="gate__post" aria-hidden="true" />
      <b className="type-mono-badge">{gate.label}</b>
      <ol className="gate__checks">
        {gate.checks.map((check) => (
          <li key={check.name} data-check={check.name}>
            {check.label}
          </li>
        ))}
      </ol>
      <span className="gate__v type-mono-badge" data-part="gate-verdict">
        {view.verdict}
      </span>
      <span className="gate__post" aria-hidden="true" />
    </div>
  );
}
