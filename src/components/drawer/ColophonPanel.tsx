import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";

// Spec 03 section 5.5, server-rendered: the Colophon tab's head and its source row. The version
// and build rows, generated at build time (D-035), arrive with U-11 and U-12.
export function ColophonPanel(): ReactNode {
  const { repository, ui } = registry.config;
  return (
    <>
      <div className="ans-k type-mono-badge">{ui.colophon.kicker}</div>
      <h2 className="ans-t type-display">{ui.colophon.title}</h2>
      <p className="ans-line type-body-answer">{ui.colophon.line}</p>
      <div className="col-rows">
        <span>{ui.colophon.sourceLabel}</span>
        <a href={repository}>{repository.replace(/^https:\/\//, "")}</a>
      </div>
    </>
  );
}
