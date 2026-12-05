// The replay player's play count is exempt (D-043) while no route handler reaches this file. The
// probe route below reaches it, so the exemption is withdrawn and the file is reported.
let plays = 0;

export function nextPlay(): number {
  plays += 1;
  return plays;
}
