import type { ReactNode } from "react";
import type { RepoCardBlock } from "@/lib/schema";
import { SampleTag } from "./SampleTag";

/**
 * `repo-card` (spec 03 §4). Repository rows with `stars`, `pushedAt` and the language, plus
 * `fetchedAt` as `cached <time>`.
 *
 * `description` and `language` may be null and render as nothing — never as a dash, which could
 * read as a value.
 */
export function RepoCard({ block }: { block: RepoCardBlock }): ReactNode {
  return (
    <div className="ag-card" data-region="block-repo">
      <SampleTag sample={block.sample} />
      <h3 className="ag-title">Repositories</h3>
      {block.repos.map((repo) => (
        <div className="ag-repo" key={repo.name}>
          <span className="ag-label">{repo.name}</span>
          {repo.description === null ? null : (
            <span className="ag-body ag-muted">{repo.description}</span>
          )}
          <span className="ag-mono-telemetry">
            {[repo.language, `${repo.stars} stars`, `pushed ${repo.pushedAt}`]
              .filter((part) => part !== null)
              .join(" · ")}
          </span>
        </div>
      ))}
      <span className="ag-mono-telemetry" data-part="telemetry">
        cached {block.fetchedAt}
      </span>
    </div>
  );
}
