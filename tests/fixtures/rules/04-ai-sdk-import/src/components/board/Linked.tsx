// Deliberately wrong (rule 4, review of batch b-19, L1): an SDK import after `//` in JSX text,
// which a comment-stripping match read as a line comment and dropped. Never imported.
export const Linked = () => <p>input // output {String(import("ai"))}</p>;
