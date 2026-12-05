import Link from "next/link";
import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { currentRelease } from "@/lib/release";
import { BootReplay } from "./BootReplay";
import { Mark } from "./Mark";
import { ReplayBadge } from "./ReplayBadge";
import { RunStateLabel } from "./RunStateLabel";

// Spec 02 section 1, spec 07 section 3.1. The top bar at rest, from the config. The run state and
// the REPLAY badge are their islands (RunStateLabel, ReplayBadge, U-4), which render the rest state
// on the server. The brand replays the boot (BootReplay, U-11). The version tag is the release the
// page was built from (D-035, D-048): a link to that release, or `untagged`, which links nowhere
// because there is no release to show. The badge is visible at every width (rule 4). The résumé
// link is an `<a>` in the HTML, so it works without JavaScript; it is not prefetched, as the ask
// box's link to `/resume` is not.
export function TopBar(): ReactNode {
  const { identity, repository, links, ui } = registry.config;
  const source = links.find((link) => link.kind === "github") ?? links[0];
  const release = currentRelease(repository);
  return (
    <header className="top" data-region="top-bar">
      <BootReplay title={ui.top.replayTitle}>
        <Mark className="brand__mark" />
        {identity.uri}
      </BootReplay>
      {release.href === null ? (
        <span className="ver type-mono-badge" data-part="version">
          {ui.top.untagged}
        </span>
      ) : (
        <a
          className="ver type-mono-badge"
          data-part="version"
          href={release.href}
          target="_blank"
          rel="noopener"
          title={ui.top.versionTitle}
        >
          {release.tag}
        </a>
      )}
      <div className="who type-label">
        {identity.name} · {identity.role.toLowerCase()}
      </div>
      <span className="sp" />
      {/* The plain résumé (spec 05 section 3, D-011). No board draws it; D-069 waives it. */}
      <Link className="cvl type-mono-tool" data-part="resume" href="/resume" prefetch={false}>
        {ui.top.resume}
      </Link>
      <a
        className="src type-mono-tool"
        href={repository}
        target="_blank"
        rel="noopener"
        aria-label={ui.top.sourceLabel}
      >
        <svg className="gh" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z" />
        </svg>
        <span>{source?.label}</span>
      </a>
      <RunStateLabel />
      <ReplayBadge word={ui.top.badge} title={ui.top.badgeTitle} />
    </header>
  );
}
