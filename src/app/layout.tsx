import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

// The title and description move to the registry with B-4: rule 15 keeps the agent's URI in the
// config, so the scaffold names the site plainly until there is a config to read it from.
export const metadata: Metadata = {
  title: "Giorgi Shubitidze",
  description: "An agent-native engineering portfolio.",
};

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
