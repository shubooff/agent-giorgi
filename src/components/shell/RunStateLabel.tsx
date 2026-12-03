"use client";

import type { ReactNode } from "react";
import type { RunLabel } from "@/lib/run/selectors";
import { useRunStateLabel } from "@/lib/run/store";
import { ErrorIcon } from "./ErrorIcon";

// Spec 02 sections 4.2 and 7.6: the top bar's run state, `data-s` and its text, from the run store.
// At rest it renders what the server rendered before the island existed: `idle`, `ready`. An
// error adds the triangle of spec 07 section 3.13 beside its word.
export function RunStateLabel(): ReactNode {
  return <RunStateView label={useRunStateLabel()} />;
}

// The markup for one label, which `/e2e/states` also renders for each of the four values.
export function RunStateView(props: { readonly label: RunLabel }): ReactNode {
  const { label } = props;
  return (
    <span className="state type-mono-badge" data-part="run-state" data-s={label.s}>
      <i />
      {label.s === "error" ? <ErrorIcon /> : null}
      <span className="state__t">{label.text}</span>
    </span>
  );
}
