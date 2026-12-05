// Deliberately wrong (rule 18): a module-level `let` is one counter for every visitor's run. The
// `let` inside the function is a request's own and is not reported. Never imported.
let calls = 0;

export function bump(): number {
  let next = calls;
  next += 1;
  calls = next;
  return calls;
}
