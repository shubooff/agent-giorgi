import type { ReactNode } from "react";
import { ruleNumber, stackRows } from "@/lib/content/colophon";
import { registry } from "@/lib/content/registry";
import { currentBuild, currentRelease } from "@/lib/release";
import { Mark } from "@/components/shell/Mark";

// Spec 03 section 5.5, server-rendered and complete without JavaScript: the Colophon's head, its
// rows, the house rules and the signature (D-052).
//
// The version row is the release the page was built from (D-035, D-048): its tag linking to the
// release, or `untagged`, which links nowhere. The stack rows print the majors installed at build
// time and drop a package that was not installed (`stackRows`). Each house rule carries its number
// in spec 00 section 4. The rules' heading is `#rules`, the anchor `/rules` focuses (spec 03
// section 5.1); it takes focus by script only, so it is out of the tab order.
export function ColophonPanel(): ReactNode {
  const { repository, identity, ui } = registry.config;
  const { colophon } = ui;
  const release = currentRelease(repository);
  return (
    <>
      <div className="ans-k type-mono-badge">{colophon.kicker}</div>
      <h2 className="ans-t type-display">{colophon.title}</h2>
      <p className="ans-line type-body-answer">{colophon.line}</p>
      <div className="col-rows">
        <span>{colophon.versionLabel}</span>
        {release.href === null ? (
          <span>{ui.top.untagged}</span>
        ) : (
          <span>
            <a href={release.href}>{release.tag}</a> · {colophon.versionNote}
          </span>
        )}
        <span>{colophon.sourceLabel}</span>
        <a href={repository}>{repository.replace(/^https:\/\//, "")}</a>
        {stackRows(colophon.stack, currentBuild().stack).map((row) => [
          <span key={`${row.label}-label`}>{row.label}</span>,
          <span key={`${row.label}-text`}>{row.text}</span>,
        ])}
      </div>
      <h3 className="ans-k rules-h type-mono-badge" id="rules" tabIndex={-1}>
        {colophon.rulesTitle}
      </h3>
      <ol className="rules">
        {colophon.rules.map((rule) => (
          <li key={rule.rule} className="type-rule" data-rule={ruleNumber(rule.rule)}>
            {rule.text}
          </li>
        ))}
      </ol>
      <div className="sig">
        <Mark className="sig__mark" />
        {`${identity.name} · ${release.tag ?? ui.top.untagged} · ${colophon.signature}`}
      </div>
    </>
  );
}
