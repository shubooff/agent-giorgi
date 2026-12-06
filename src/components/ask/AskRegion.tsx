import Link from "next/link";
import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { AskBox } from "./AskBox";

// Spec 02 section 1, spec 03 section 3, spec 07 section 3.3: the ask region. AskBox (spec 03) renders
// the form and the chips from the config, so the first HTML is the box at rest. Without JavaScript the
// box says that it needs JavaScript and links to /resume (spec 02 section 4.3). The bare form submits
// nowhere: `method="dialog"` outside a <dialog> ends the submission without a request, and Enter
// neither leaves the page nor drops the text (D-041). A live question is the island's to post (Y-2):
// with `features.livePrompts`, or in a build with the state route (`stateRoute`, the flag) when the
// address says `?live=on` (spec 03 section 9.2).
export function AskRegion(props: { readonly stateRoute: boolean }): ReactNode {
  const { config, featured } = registry;
  const { ask } = config.ui;
  const chips = ask.chips.map((id) => ({
    id,
    label: featured.find((query) => query.id === id)?.chip ?? id,
  }));
  return (
    <section className="ask" data-region="ask" aria-label={ask.region}>
      <AskBox
        maxLength={config.model.maxPromptChars}
        placeholder={ask.placeholder}
        label={ask.label}
        submit={ask.submit}
        words={{ liveOff: ask.liveOff, live: ask.live }}
        livePrompts={config.features.livePrompts}
        testSwitch={props.stateRoute}
        chips={chips}
        commands={config.commands}
        note={
          <noscript>
            <p className="ask__nojs type-caption">
              {ask.noScript}{" "}
              <Link href="/resume" prefetch={false}>
                {ask.noScriptLink}
              </Link>
            </p>
          </noscript>
        }
      />
    </section>
  );
}
