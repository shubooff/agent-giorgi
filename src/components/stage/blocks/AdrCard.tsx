"use client";

import { type ReactNode, useState } from "react";
import type { AdrCardBlock, AdrCardRow, AdrVariant } from "@/lib/schema";
import { SampleTag } from "./SampleTag";

type Variant = "naive" | "enterprise";

const VARIANTS: readonly Variant[] = ["naive", "enterprise"];

/**
 * `adr-card` (spec 03 §4, spec 07 §3.11). A naive/enterprise toggle per ADR.
 *
 * **Both panels are always drawn**, stacked in one grid cell, so the card's height is the taller of
 * the two and switching tabs animates no size. The hidden one keeps its box and is taken out of the
 * accessibility tree with `visibility: hidden`, which `hidden` on a `tabpanel` would also do but
 * without reserving the space.
 *
 * It reads nothing from the registry and nothing from the store: what it shows is what the tool
 * returned (D-003).
 */
export function AdrCard({ block }: { block: AdrCardBlock }): ReactNode {
  return (
    <div className="ag-card" data-region="block-adr">
      <SampleTag sample={block.sample} />
      {block.adrs.map((adr, index) => (
        <div key={adr.id} className="ag-adr">
          <AdrEntry adr={adr} blockId={block.id} defaultVariant={block.defaultVariant} />
          {index < block.adrs.length - 1 ? <div className="ag-adr__rule" /> : null}
        </div>
      ))}
    </div>
  );
}

function AdrEntry({
  adr,
  blockId,
  defaultVariant,
}: {
  adr: AdrCardRow;
  blockId: string;
  defaultVariant: Variant;
}): ReactNode {
  const [selected, setSelected] = useState<Variant>(defaultVariant);
  const group = `${blockId}-${adr.id}`;

  return (
    <>
      <span className="ag-cite">
        {adr.id} · {adr.date} · {adr.status}
      </span>
      <h3 className="ag-title">{adr.title}</h3>
      <p className="ag-body ag-muted">{adr.context}</p>

      <div className="ag-tabs" role="tablist" aria-label={`${adr.title} variants`}>
        {VARIANTS.map((variant) => (
          <button
            key={variant}
            type="button"
            className="ag-tab"
            role="tab"
            id={`${group}-t-${variant}`}
            aria-controls={`${group}-p-${variant}`}
            aria-selected={selected === variant}
            tabIndex={selected === variant ? 0 : -1}
            onClick={() => {
              setSelected(variant);
            }}
          >
            {adr[variant].label}
          </button>
        ))}
      </div>

      <div className="ag-adr__panels">
        {VARIANTS.map((variant) => (
          <VariantPanel
            key={variant}
            id={`${group}-p-${variant}`}
            labelledBy={`${group}-t-${variant}`}
            variant={adr[variant]}
            hidden={selected !== variant}
          />
        ))}
      </div>

      <div>
        <span className="ag-mono-badge ag-muted">Consequences</span>
        <ul className="ag-adr__bullets ag-body ag-muted">
          {adr.consequences.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </>
  );
}

function VariantPanel({
  id,
  labelledBy,
  variant,
  hidden,
}: {
  id: string;
  labelledBy: string;
  variant: AdrVariant;
  hidden: boolean;
}): ReactNode {
  // `data-hidden` rather than the `hidden` attribute: Tailwind's base layer sets
  // `[hidden] { display: none !important }`, which would collapse the panel's box and let the card
  // change size as the tabs switch. `visibility: hidden` keeps the box and still takes the panel
  // out of the accessibility tree.
  return (
    <div
      className="ag-adr__panel"
      role="tabpanel"
      id={id}
      aria-labelledby={labelledBy}
      data-hidden={hidden ? "" : undefined}
    >
      <p className="ag-body">{variant.summary}</p>
      <ul className="ag-adr__bullets ag-body ag-muted">
        {variant.bullets.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <span className="ag-mono-telemetry">COST · {variant.cost}</span>
    </div>
  );
}
