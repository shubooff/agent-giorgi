// Rule 12: an interface that restates ThingSchema's shape instead of inferring it.
export interface Thing {
  readonly id: string;
  readonly title: string;
}

export function ThingCard({ thing }: { thing: Thing }): string {
  return thing.title;
}
