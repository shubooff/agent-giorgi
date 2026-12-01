import type { ReactNode } from "react";

// Rule 9's build half: `/` must prerender, and with `dynamic = "error"` a request-time API
// anywhere under this page fails `pnpm build` instead of quietly turning `/` dynamic.
export const dynamic = "error";

// The empty board. U-2 renders the regions of ARCHITECTURE section 5 here, from the config.
export default function Page(): ReactNode {
  return <main id="board" data-region="board" />;
}
