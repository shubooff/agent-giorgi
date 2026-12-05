// Allowed (rule 18): the replay player's play count is the browser page's (D-043), and no route
// handler reaches this file.
let plays = 0;

export function nextPlay(): number {
  plays += 1;
  return plays;
}
