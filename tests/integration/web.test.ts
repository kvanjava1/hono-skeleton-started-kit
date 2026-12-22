import { describe, expect, test } from "bun:test";
import { setupTestEnvironment } from "../helpers/setup.ts";

setupTestEnvironment();

import { app } from "../../src/app.ts";

describe("Web root (example demo removed)", () => {
  test("GET / answers 404 — no root page by design", async () => {
    const res = await app.fetch(new Request("http://localhost/"));
    expect(res.status).toBe(404);
  });

  test("GET /admin/login still serves the Inertia HTML shell", async () => {
    const res = await app.fetch(new Request("http://localhost/admin/login"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");

    const text = await res.text();
    expect(text).toContain('data-page="app"');
    expect(text).toContain('"component":"dashboard-admin\\/Admin\\/Login"');
    expect(text).toContain('rel="stylesheet"');
  });
});

describe("Security & Common Middlewares", () => {
  test("response includes security headers", async () => {
    const res = await app.fetch(new Request("http://localhost/system/health"));
    expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    // Same-origin requests keep the full Referer so the 303 redirect-back
    // fallback and csrfGuard's Origin/Referer layer keep working.
    expect(res.headers.get("referrer-policy")).toBe(
      "strict-origin-when-cross-origin",
    );
  });
});
