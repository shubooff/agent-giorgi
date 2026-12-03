"use client";

import type { ReactNode } from "react";
import { useRequestBoot } from "@/lib/ui/store";

// The top bar's brand as a control (spec 07 section 3.1): activating it asks for the boot again.
// It only raises the UI store's `bootRequest`; the overlay decides whether a replay may run (not
// while a run is in progress, spec 02 section 12). Its mark and URI are server-rendered children.
export function BootReplay(props: {
  readonly title: string;
  readonly children: ReactNode;
}): ReactNode {
  const requestBoot = useRequestBoot();
  return (
    <button
      className="brand type-mono-uri"
      type="button"
      title={props.title}
      onClick={() => {
        requestBoot();
      }}
    >
      {props.children}
    </button>
  );
}
