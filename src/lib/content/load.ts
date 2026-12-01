import * as z from "zod";
import { ContentItemSchema, type ContentItem } from "@/lib/schema";

// One loaded file: the item it default-exports, and the path a load error names.
export interface ContentFile {
  readonly path: string;
  readonly item: ContentItem;
}

// A load failure has to name the file and the field, because that is all a build log shows
// (rule 20, spec 01 section 2).
export function parseOrThrow<S extends z.ZodType>(
  schema: S,
  value: unknown,
  path: string,
): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(`${path}: does not match its schema\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

// Each key is a file path and each value that file's module namespace, whose `default` is the one
// content item it exports. A file that exports nothing is reported by path like any other failure.
export function parseContentEntries(
  modules: Readonly<Record<string, unknown>>,
): readonly ContentFile[] {
  return Object.keys(modules)
    .toSorted()
    .map((path) => {
      const namespace = modules[path];
      if (typeof namespace !== "object" || namespace === null || !("default" in namespace)) {
        throw new Error(`${path}: must default-export one content item`);
      }
      return { path, item: parseOrThrow(ContentItemSchema, namespace.default, path) };
    });
}
