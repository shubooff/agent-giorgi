import type { ReactNode } from "react";
import { Mark } from "@/components/shell/Mark";
import { registry } from "@/lib/content/registry";
import { loopSteps, meter, stepCounter } from "@/lib/run/selectors";
import { initialState } from "@/lib/run/state";

// Spec 02 section 1, spec 07 section 3.5: the agent card at rest — its name and model, the step
// counter, the loop with the config's captions, the think line and the empty meter. LoopState (U-5)
// writes the steps' `data-s`, the counter, the think line and the meter.
export function AgentCard(): ReactNode {
  const { model, ui } = registry.config;
  const state = initialState();
  const steps = loopSteps(state);
  return (
    <section className="node agent" data-region="agent" aria-label={ui.agent.label}>
      <div className="agent__h">
        <Mark className="core" />
        <b className="type-title">{ui.agent.name}</b>
        <span className="agent__model type-mono-badge">{model.id}</span>
        <span className="round type-mono-badge" data-part="round">
          {stepCounter(state)}
        </span>
      </div>
      <div className="loop">
        {ui.agent.loop.map((step) => (
          <div className="step" key={step.step} data-step={step.step} data-s={steps[step.step]}>
            <b className="type-mono-badge">{step.name}</b>
            <span className="type-caption">{step.caption}</span>
          </div>
        ))}
      </div>
      <div className="agent__f">
        <span className="think type-think" data-part="think">
          {ui.agent.idle}
        </span>
        <span className="type-mono-badge" data-part="meter">
          {meter(state)}
        </span>
      </div>
    </section>
  );
}
