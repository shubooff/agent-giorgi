import type { About } from "@/lib/schema";

export default {
  kind: "about",
  id: "about",
  story:
    "Giorgi began as a developer, went on to lead the team behind a large e-commerce platform, and works today as a solutions architect. He designs systems around their seams and builds AI whose answers have to show their sources.",
  principles: [
    { id: "principle-contract", text: "Agree on the contract before anyone writes the code." },
    { id: "principle-small", text: "Ship the smallest thing that proves the idea." },
    { id: "principle-sources", text: "If an answer cannot show its sources, it is not done." },
  ],
  now: "Building this site · learning .NET Aspire",
  contact: {
    id: "contact",
    email: "hello@example.com",
    availability: "Open to senior architecture and lead roles · remote · EU time zones",
  },
  sample: true,
} satisfies About;
