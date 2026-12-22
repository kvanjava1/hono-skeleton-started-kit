import { beforeEach, describe, expect, test } from "bun:test";
import { setupTestEnvironment } from "../helpers/setup.ts";

setupTestEnvironment();

import { app } from "../../src/app.ts";
import { resetConfigCors } from "../../src/configs/index.ts";

beforeEach(() => {
  delete process.env.CORS_ORIGIN;
  resetConfigCors();
});

/**
 * The API surface is empty until the first domain lands, so these tests
 * probe CORS with OPTIONS preflights: hono/cors answers them directly from
 * the middleware (204) before routing, independent of any registered route.
 */
const preflight = (origin: string) =>
  app.fetch(
    new Request("http://localhost/api/products", {
      method: "OPTIONS",
      headers: {
        origin,
        "access-control-request-method": "PATCH",
      },
    }),
  );

describe("API CORS policy (explicit allowlist, no wildcard default)", () => {
  test("default: preflight gets no Access-Control-Allow-Origin", async () => {
    const res = await preflight("https://evil.example.com");
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  test("configured origin is echoed only on exact match", async () => {
    process.env.CORS_ORIGIN = "https://app.example.com";
    resetConfigCors();

    const allowed = await preflight("https://app.example.com");
    expect(allowed.headers.get("access-control-allow-origin")).toBe(
      "https://app.example.com",
    );

    const denied = await preflight("https://other.example.com");
    expect(denied.headers.get("access-control-allow-origin")).toBeNull();
  });

  test("comma-separated allowlist matches each entry", async () => {
    process.env.CORS_ORIGIN = "https://a.example.com, https://b.example.com";
    resetConfigCors();

    const res = await preflight("https://b.example.com");
    expect(res.headers.get("access-control-allow-origin")).toBe(
      "https://b.example.com",
    );
  });

  test("preflight allows PATCH and caches the result for a day", async () => {
    process.env.CORS_ORIGIN = "https://app.example.com";
    resetConfigCors();

    const res = await preflight("https://app.example.com");
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-methods")).toContain("PATCH");
    expect(res.headers.get("access-control-max-age")).toBe("86400");
  });
});
