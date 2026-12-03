import Link from "next/link";
import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";

// Spec 02 section 1, spec 03 section 3, spec 07 section 3.3: the ask box at rest. AskBox (spec 03)
// takes the form over once hydrated. Without JavaScript the box says that it needs JavaScript and
// links to /resume (spec 02 section 4.3). Live questions are off (D-031), so the bare form submits
// nowhere: `method="dialog"` outside a <dialog> ends the submission without a request, and Enter
// neither leaves the page nor drops the text (D-041).
export function AskRegion(): ReactNode {
  const { config, featured } = registry;
  const { ask } = config.ui;
  return (
    <section className="ask" data-region="ask" aria-label={ask.region}>
      <form method="dialog">
        <input
          className="type-input"
          maxLength={config.model.maxPromptChars}
          placeholder={ask.placeholder}
          aria-label={ask.label}
          autoComplete="off"
        />
        <button type="submit" className="type-mono-badge">
          {ask.submit}
        </button>
      </form>
      <noscript>
        <p className="ask__nojs type-caption">
          {ask.noScript}{" "}
          <Link href="/resume" prefetch={false}>
            {ask.noScriptLink}
          </Link>
        </p>
      </noscript>
      <div className="chips">
        {ask.chips.map((id) => (
          <button className="chip type-chip" type="button" key={id} data-chip-id={id}>
            {featured.find((query) => query.id === id)?.chip}
          </button>
        ))}
      </div>
    </section>
  );
}
