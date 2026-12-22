import { beforeEach, describe, expect, test } from "bun:test";
import { setupTestEnvironment } from "../helpers/setup.ts";

setupTestEnvironment({ METRICS_ENABLED: "true", LOG_LEVEL: "error" });

import { app } from "../../src/app.ts";
import { resetConfigApp } from "../../src/configs/index.ts";
import { resetMetrics } from "../../src/libraries/metrics/index.ts";

beforeEach(() => {
  resetMetrics();
  process.env.METRICS_ENABLED = "true";
  process.env.METRICS_TOKEN = "";
  resetConfigApp();
});

describe("GET /system/metrics", () => {
  test("returns 200 with Prometheus text when enabled", async () => {
    const res = await app.fetch(new Request("http://localhost/system/metrics"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");

    const text = await res.text();
    expect(text).toContain("# HELP http_requests_total");
  });

  test("records request metrics with the matched route label", async () => {
    await app.fetch(new Request("http://localhost/admin/login"));

    const text = await (
      await app.fetch(new Request("http://localhost/system/metrics"))
    ).text();

    expect(text).toMatch(
      /http_requests_total\{[^}]*path="\/admin\/login"[^}]*\}/,
    );
  });

  test("classifies requests as system or web via the kind label", async () => {
    await app.fetch(new Request("http://localhost/admin/login"));
    await app.fetch(new Request("http://localhost/system/health"));

    const text = await (
      await app.fetch(new Request("http://localhost/system/metrics"))
    ).text();

    expect(text).toMatch(/http_requests_total\{[^}]*kind="web"[^}]*\}/);
    expect(text).toMatch(/http_requests_total\{[^}]*kind="system"[^}]*\}/);
  });

  test("does not record requests to /system/metrics itself", async () => {
    await app.fetch(new Request("http://localhost/system/metrics"));
    await app.fetch(new Request("http://localhost/system/metrics"));

    const text = await (
      await app.fetch(new Request("http://localhost/system/metrics"))
    ).text();

    expect(text).not.toContain('path="/system/metrics"');
  });

  test("does not create a session or set cookies on scrapes", async () => {
    const res = await app.fetch(new Request("http://localhost/system/metrics"));
    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  test("returns 404 when metrics are disabled", async () => {
    process.env.METRICS_ENABLED = "false";
    resetConfigApp();

    const res = await app.fetch(new Request("http://localhost/system/metrics"));
    expect(res.status).toBe(404);
  });

  test("enforces the shared-secret token when configured", async () => {
    process.env.METRICS_TOKEN = "secret-token";
    resetConfigApp();

    const unauthorized = await app.fetch(
      new Request("http://localhost/system/metrics"),
    );
    expect(unauthorized.status).toBe(401);

    const authorized = await app.fetch(
      new Request("http://localhost/system/metrics", {
        headers: { "x-metrics-token": "secret-token" },
      }),
    );
    expect(authorized.status).toBe(200);
  });
});
