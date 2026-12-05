// The agent route's limiter is the one server-side `let` rule 18 exempts, by file and name (D-076).
type Limits = { readonly check: () => boolean };

let current: Limits | undefined;

export function limits(): Limits {
  current ??= { check: () => true };
  return current;
}
