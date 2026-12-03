import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { GateState } from "./GateState";

// Spec 02 section 1, spec 07 section 3.4: the input gate, docked under the ask box. Its checks stay
// in the accessible tree at every width (spec 02 section 3.4). GateState writes `data-s`, each
// check's `data-pass` and the verdict; the server renders it at rest. Only the label and the
// checks cross to the client.
export function GateCard(): ReactNode {
  const { label, checks } = registry.config.gate;
  return <GateState gate={{ label, checks }} />;
}
