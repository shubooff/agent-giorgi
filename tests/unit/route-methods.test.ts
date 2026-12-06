import { NextRequest } from "next/server";
import type { AppRouteHandlers } from "next/dist/server/route-modules/app-route/module";
import { autoImplementMethods } from "next/dist/server/route-modules/app-route/helpers/auto-implement-methods";
import { HTTP_METHODS, type HTTP_METHOD } from "next/dist/server/web/http";
import { afterEach, describe, expect, it, vi } from "vitest";

// #263 (found by Y-3's abuse pass, docs/log/2026-12-06-132-abuse-pass.md): every answer of the
// POST-only routes carries `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`, the
// answers to the other methods included (spec 04 sections 2 and 8, spec 05 section 1).
//
// A route module is read here the way Next.js 16.4 reads it: `autoImplementMethods`, the
// framework's own helper, answers a method the module does not export with a bare 405, an
// unexported HEAD with GET's handler, and an unexported OPTIONS with a 204 carrying `Allow`, none
// of them with either header. Calling the module through it is what `next dev` and `next start`
// do, so a route that leaves a method to the framework fails here (the curl half is in the log).
// No model and no network is reached: every method but POST answers before the environment is read.

type Module = Readonly<Record<string, unknown>>;

function frameworkHandlers(route: Module): Record<HTTP_METHOD, (request: NextRequest) => unknown> {
  const userland: AppRouteHandlers = {};
  for (const method of HTTP_METHODS) {
    const handler = route[method];
    if (typeof handler === "function") {
      userland[method] = (request, context): unknown => handler(request, context);
    }
  }
  const methods = autoImplementMethods(userland);
  const params = Promise.resolve({});
  const out: Partial<Record<HTTP_METHOD, (request: NextRequest) => unknown>> = {};
  for (const method of HTTP_METHODS) {
    out[method] = (request) => methods[method](request, { params });
  }
  return out as Record<HTTP_METHOD, (request: NextRequest) => unknown>;
}

async function answer(route: Module, url: string, method: HTTP_METHOD): Promise<Response> {
  const result: unknown = await frameworkHandlers(route)[method](
    new NextRequest(url, {
      method,
      headers: {
        Origin: "https://evil.example",
        "Access-Control-Request-Method": "POST",
        "Content-Type": "text/plain",
      },
    }),
  );
  if (!(result instanceof Response)) throw new Error(`${method} did not answer a Response`);
  return result;
}

const NOT_POST = HTTP_METHODS.filter((method) => method !== "POST");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each([
  ["/api/agent", "http://127.0.0.1:3000/api/agent", () => import("../../src/app/api/agent/route")],
  [
    "/api/contact",
    "http://127.0.0.1:3000/api/contact",
    () => import("../../src/app/api/contact/route"),
  ],
  ["/api/mcp", "http://127.0.0.1:3000/api/mcp", () => import("../../src/app/api/mcp/route")],
])("%s answers every method but POST with a 405", (_name, url, load) => {
  it.each(NOT_POST)("%s is a 405 with Allow: POST, no-store and nosniff", async (method) => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("no network in this suite")));
    const route: Module = await load();
    const response = await answer(route, url, method);
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    // A preflight from another origin is still refused: nothing grants it.
    for (const name of response.headers.keys()) expect(name).not.toMatch(/^access-control-/);
  });
});
