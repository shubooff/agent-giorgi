"use client";

import type { ReactNode } from "react";
import { useGate } from "@/lib/run/store";
import { useUi } from "@/lib/ui/store";
import { type GateConfig, GateView } from "./card-views";

// Spec 02 sections 4.2 and 7.3: the gate's island. It renders the gate itself, as RunAttributes
// renders the board, so `data-s`, each check's `data-pass` and the verdict are attributes of the
// element React owns. The ask text is the UI store's, handed to the selector, never stored in the
// run store (rule 2). Before any run and with an empty box it renders what the server rendered.
export function GateState(props: { readonly gate: GateConfig }): ReactNode {
  const askText = useUi((ui) => ui.askText);
  const view = useGate(askText);
  return <GateView gate={props.gate} view={view} />;
}
