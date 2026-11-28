import type { ReactNode } from "react";
import { FixtureRunner } from "@/components/replay/FixtureRunner";
import { registry } from "@/lib/content/registry";
import { GraphStoreProvider } from "@/lib/graph/store";

export default function Page(): ReactNode {
  return (
    <GraphStoreProvider config={registry.config}>
      <main className="flex min-h-dvh items-center justify-center p-6">
        <p data-testid="scaffold" className="font-mono text-sm tracking-tight text-muted uppercase">
          {registry.config.identity.uri}
        </p>
      </main>
      <FixtureRunner />
    </GraphStoreProvider>
  );
}
