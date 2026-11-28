import type { ReactNode } from "react";
import { SHELL_DEFAULTS } from "@/components/shell/app-root";
import { runtimeLabel } from "@/env";
import { registry } from "@/lib/content/registry";
import { ModeSwitcher } from "./ModeSwitcher";

// The plain résumé page of P-3 (#38). A string rather than a `next/link`, because `typedRoutes`
// types `Link`'s href against the routes that exist and this one does not exist yet.
const RESUME_HREF = "/resume";

/**
 * The 48px strip across the top (spec 02 section 8, spec 07 section 3.8). Server-rendered apart
 * from the mode switcher: identity and links come from the config, the runtime label from the
 * environment, and the status dot takes its colour from the app root's `data-run` in CSS, so it
 * holds no logic of its own.
 */
export function TopStrip(): ReactNode {
  const { identity, links } = registry.config;

  return (
    <header className="ag-strip" data-region="top-strip">
      <div className="ag-strip__left">
        <span className="ag-strip__uri" data-part="uri">
          {identity.uri}
        </span>
        <span className="ag-dot" data-part="status-dot" />
        <span className="ag-badge">
          {runtimeLabel === "" ? "Online" : `Online · ${runtimeLabel}`}
        </span>
        {/* TODO(#23): the replay player gives the badge its full words — `REPLAY · recorded
            <date>` or `REPLAY · fixture <name>` (spec 03 section 2). An idle page has neither a
            trace nor a recording date, so it says only what is true. */}
        <span className="ag-tag" data-part="mode-badge">
          Replay
        </span>
      </div>

      <ModeSwitcher initialMode={SHELL_DEFAULTS.mode} />

      <div className="ag-strip__right">
        {/* The config carries GitHub only; the owner's LinkedIn URL is not in the repository and
            P-7 (#42) adds it. Nothing here invents one (rule 3). */}
        {links.map((link) => (
          <a key={link.href} href={link.href} rel="noreferrer">
            {link.label}
          </a>
        ))}
        <a href={RESUME_HREF}>Resume</a>
        <span className="ag-kbd">⌘K</span>
      </div>
    </header>
  );
}
