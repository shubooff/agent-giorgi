import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { registry } from "@/lib/content/registry";
import "./globals.css";

// The title is the agent's own URI, read from the config rather than typed here: rule 15 keeps
// every `agent://` literal in agent.config.ts, and this is shipped metadata on every page.
export const metadata: Metadata = {
  title: registry.config.identity.uri,
  description: "An agent-native engineering portfolio.",
};

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
