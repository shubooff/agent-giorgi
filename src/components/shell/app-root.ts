// The app root is `main.shell`: spec 02 section 1 puts `data-mode`, `data-source` and `data-run`
// there and nowhere else. The client parts that write them are rendered inside it but must not
// turn it into a client component, so they reach it by id rather than by a ref.
export const APP_ROOT_ID = "shell";

export const SHELL_DEFAULTS = Object.freeze({
  mode: "human",
  source: "replay",
  run: "idle",
} as const);
