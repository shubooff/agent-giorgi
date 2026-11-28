// Deliberately wrong: rule 16 (D-009) allows no loading.tsx under src/app/. Never imported.
export default function Loading(): string {
  return "loading";
}
