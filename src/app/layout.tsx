import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { BootScript } from "@/components/shell/BootScript";
import { NoScriptStyle } from "@/components/shell/NoScriptStyle";
import { siteOrigin } from "@/env";
import { registry } from "@/lib/content/registry";
import { siteMetadata } from "@/lib/content/site-metadata";
import "./globals.css";

// Read from the registry, which also puts it in every route's module graph: a bad config or
// content file fails `pnpm build` (rule 20). Spec 05 section 5: `siteMetadata` builds the title,
// the descriptions (marked while samples remain, D-016), Open Graph, the Twitter card and the
// `/llms.txt` alternate. The base for the absolute URLs is the site's origin; a build without one
// gets Next.js's own fallback, the deployment's URL on Vercel, rather than a host written here
// (spec 06 section 1).
export const metadata: Metadata = siteMetadata(registry, siteOrigin());

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <BootScript />
        <NoScriptStyle />
      </head>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
