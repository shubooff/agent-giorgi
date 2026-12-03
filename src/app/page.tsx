import type { ReactNode } from "react";
import { Board } from "@/components/board/Board";
import { TopBar } from "@/components/shell/TopBar";

// Spec 02 section 1: `/` is a static Server Component, complete in its first HTML (rule 9). The
// islands of spec 02 section 4.2 mount beside these as their tasks land.
export const dynamic = "error";

export default function Page(): ReactNode {
  return (
    <>
      <TopBar />
      <Board />
      <div className="boot" data-region="boot" aria-hidden="true" hidden />
    </>
  );
}
