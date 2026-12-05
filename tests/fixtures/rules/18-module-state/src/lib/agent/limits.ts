// Only `let current` is exempt in this file (D-076): a second module-level `let` is still reported.
type Limits = { readonly check: () => boolean };

let current: Limits | undefined;
let seen = 0;

export function limits(): Limits {
  seen += 1;
  current ??= { check: () => seen > 0 };
  return current;
}
