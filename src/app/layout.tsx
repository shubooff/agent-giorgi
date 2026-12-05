import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { BootScript } from "@/components/shell/BootScript";
import { NoScriptStyle } from "@/components/shell/NoScriptStyle";
import { siteOrigin } from "@/env";
import { registry } from "@/lib/content/registry";
import "./globals.css";

// Read from the registry, which also puts it in every route's module graph: a bad config or
// content file fails `pnpm build` (rule 20). Spec 05 section 5: the title, the description, Open
// Graph and the Twitter card from the identity, and `/llms.txt` as the plain-text alternate. The
// image itself comes from `opengraph-image.tsx` by the file convention. The base for the absolute
// URLs is the site's origin; a build without one gets Next.js's own fallback, the deployment's
// URL on Vercel, rather than a host written here (spec 06 section 1).
const { identity } = registry.config;
const origin = siteOrigin();

export const metadata: Metadata = {
  ...(origin === null ? {} : { metadataBase: new URL(origin) }),
  title: identity.name,
  description: identity.summary,
  alternates: { types: { "text/plain": "/llms.txt" } },
  openGraph: {
    type: "profile",
    title: identity.name,
    description: identity.summary,
    siteName: identity.uri,
  },
  twitter: {
    card: "summary_large_image",
    title: identity.name,
    description: identity.summary,
  },
};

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
