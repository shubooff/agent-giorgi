import { createAnthropic } from "@ai-sdk/anthropic";

// The live path's model (security M4 of the review of batch b-19). Built without a `baseURL`,
// `@ai-sdk/anthropic` 4.0.114 reads `ANTHROPIC_BASE_URL` from `process.env` and sends the key
// wherever it points (`loadOptionalSetting` in its `createAnthropic`, read in the installed
// package's `dist/index.js` on 2026-12-05). That is a read of the environment outside `src/env.ts`,
// where rule 10 cannot see it. So the URL is fixed here, to the package's own default for an
// unset variable, `https://api.anthropic.com/v1`, and nothing in the environment changes it.
export const PROVIDER_BASE_URL = "https://api.anthropic.com/v1";

export function liveModel(
  apiKey: string,
  modelId: string,
): ReturnType<ReturnType<typeof createAnthropic>> {
  return createAnthropic({ apiKey, baseURL: PROVIDER_BASE_URL })(modelId);
}
