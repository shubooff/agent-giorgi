import { afterEach, describe, expect, it, vi } from "vitest";
import { fixture } from "./helpers/runs";

// Spec 03 section 9.4: the state route's source answers a fixture by name with the flag, refuses
// anything but a plain name, and is a 404 without the flag. The build half (that a normal build
// serves the 404 and ships no fixture) is `pnpm check:routes`.

const flags = vi.hoisted(() => ({ e2e: true }));

vi.mock("@/env", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    get e2e(): boolean {
      return flags.e2e;
    },
  };
});

const { GET, dynamic } = await import("@/app/e2e/fixtures/[name]/route");

function get(name: string): Promise<Response> {
  return GET(new Request(`http://localhost/e2e/fixtures/${name}`), {
    params: Promise.resolve({ name }),
  });
}

afterEach(() => {
  flags.e2e = true;
});

describe("/e2e/fixtures/<name>", () => {
  it("is dynamic: nothing is enumerated at build time", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("answers a fixture as its parsed trace", async () => {
    const response = await get("fit-run");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(fixture("fit-run"));
  });

  it.each(["../package", "Fit-run", "fit_run", "fit-run.json", "", "-x"])(
    "refuses %j as a name before it touches the disk",
    async (name) => {
      expect((await get(name)).status).toBe(400);
    },
  );

  it("a name with no file is a 404", async () => {
    expect((await get("no-such-run")).status).toBe(404);
  });

  it("without the flag every request is a 404 with no body", async () => {
    flags.e2e = false;
    const response = await get("fit-run");
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("");
  });
});
