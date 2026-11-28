import type { ReactNode } from "react";

export default function Page(): ReactNode {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <p
        data-testid="scaffold"
        className="font-mono text-sm tracking-tight text-text-muted uppercase"
      >
        agent://giorgi-shubitidze
      </p>
    </main>
  );
}
