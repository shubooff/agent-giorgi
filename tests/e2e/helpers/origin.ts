// The origin `pnpm test:e2e` builds with (spec 00 section 2). The script writes
// `${NEXT_PUBLIC_SITE_ORIGIN:-http://127.0.0.1:3100}`, and the shell's `:-` treats an empty value as
// unset, so a spec that rebuilds the build's text from the variable must do the same.
export const DEFAULT_E2E_ORIGIN = "http://127.0.0.1:3100";

export function e2eOrigin(value: string | undefined): string {
  return value === undefined || value === "" ? DEFAULT_E2E_ORIGIN : value;
}
