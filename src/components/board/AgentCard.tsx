import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { LoopState } from "./LoopState";

// Spec 02 section 1, spec 07 section 3.5: the agent card — its name and model, the step counter,
// the loop with the config's captions, the think line and the meter. LoopState writes the steps'
// `data-s`, the counter, the think line and the meter; the server renders it at rest.
export function AgentCard(): ReactNode {
  const { model, ui } = registry.config;
  return <LoopState ui={ui.agent} model={model.id} />;
}
