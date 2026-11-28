import type { ReactNode } from "react";
import type { UiBlock } from "@/lib/schema";
import { AdrCard } from "./AdrCard";
import { CodeCompare } from "./CodeCompare";
import { RepoCard } from "./RepoCard";
import { SequenceDiagram } from "./SequenceDiagram";
import { StackMatrix } from "./StackMatrix";
import { TopologyCard } from "./TopologyCard";

/**
 * One block in, one card out. The switch is exhaustive over `UiBlockSchema`'s discriminator, so a
 * block added to the union without a component here is a type error rather than a blank space.
 *
 * `contact-card` is R-4's (#26): it is the one block with behaviour, and until that lands it
 * renders nothing rather than a form that cannot be approved.
 */
export function BlockView({ block }: { block: UiBlock }): ReactNode {
  switch (block.block) {
    case "adr-card":
      return <AdrCard block={block} />;
    case "stack-matrix":
      return <StackMatrix block={block} />;
    case "topology-card":
      return <TopologyCard block={block} />;
    case "repo-card":
      return <RepoCard block={block} />;
    case "sequence-diagram":
      return <SequenceDiagram block={block} />;
    case "code-compare":
      return <CodeCompare block={block} />;
    case "contact-card":
      return null;
  }
}
