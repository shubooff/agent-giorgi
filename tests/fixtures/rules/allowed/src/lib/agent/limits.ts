// Allowed: one of the two files rule 18 names as holding process-wide state — the in-memory
// limiter of spec 06 section 5. Also the shape rule 5 allows: an absolute-URL fetch inside
// src/lib/agent/, which is where a provider call belongs.
let hits = 0;

export async function checkLimits(): Promise<{ ok: boolean; remaining: number }> {
  hits += 1;
  await fetch("https://store.example.test/incr", { method: "POST" });
  return { ok: hits < 10, remaining: Math.max(0, 10 - hits) };
}
