import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { NoScriptStyle } from "@/components/shell/NoScriptStyle";
import { registry } from "@/lib/content/registry";
import "./globals.css";

// Read from the registry, which also puts it in every route's module graph: a bad config or
// content file fails `pnpm build` (rule 20).
export const metadata: Metadata = {
  title: registry.config.identity.name,
  description: registry.config.identity.summary,
};

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <head>
        <NoScriptStyle />
      </head>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
