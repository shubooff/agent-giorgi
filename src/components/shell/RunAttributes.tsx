"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { APP_ROOT_ID } from "./app-root";
import { useShellRun } from "./run-store";

/**
 * Writes `data-run` and `data-source` on the app root (spec 02 sections 1 and 2). It renders
 * nothing: the server already rendered the idle values, and everything that reacts to a run is
 * CSS selecting on these two attributes.
 */
export function RunAttributes(): ReactNode {
  const { run, source } = useShellRun();

  useEffect(() => {
    const root = document.getElementById(APP_ROOT_ID);
    if (root === null) return;
    root.setAttribute("data-run", run);
    root.setAttribute("data-source", source);
  }, [run, source]);

  return null;
}
