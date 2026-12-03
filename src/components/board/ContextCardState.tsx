"use client";

import type { ReactNode } from "react";
import type { ContextCard } from "@/lib/schema";
import { useContextCard } from "@/lib/run/store";
import { ContextCardView } from "./card-views";

// Spec 02 sections 4.2 and 7.5: one context card's island, its `data-s` and its line from the run
// store. At rest it renders what the server rendered: `idle` and the config's caption.
export function ContextCardState(props: { readonly card: ContextCard }): ReactNode {
  const view = useContextCard(props.card.id);
  return <ContextCardView card={props.card} view={view} />;
}
