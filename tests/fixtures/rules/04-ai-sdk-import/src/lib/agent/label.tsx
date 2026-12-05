// Deliberately wrong (rule 4): JSX read as code. `https://` in JSX text is text, and the scanner
// read its `//` as a comment that hid the rest of the line; `</b>` is a closing tag, and the scanner
// read its `/` as the start of a regular expression that ran to the next `/` on the line. Each hid
// an import of the SDK (review of batch b-19, correctness finding 7; security finding L1). A
// client island reaches this file. Never served.
export const Docs = () => <span>docs: https://sdk.vercel.ai {String(import("ai"))}</span>;

export const pair = [<b key="a">a</b>, import("@ai-sdk/anthropic"), 1 / 2];
