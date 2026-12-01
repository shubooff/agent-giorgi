// Deliberately wrong: rule 10 also forbids reading the environment by destructuring. Never imported.
const { env } = process;
export const origin = env.NEXT_PUBLIC_SITE_ORIGIN;
