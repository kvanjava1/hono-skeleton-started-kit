import { beforeEach, describe, expect, test } from "bun:test";
import {
  classifyRequestKind,
  httpRequestDurationMs,
  httpRequestsTotal,
  normalizeRoutePath,
  renderMetrics,
  resetMetrics,
} from "../../src/libraries/metrics/index.ts";

describe("normalizeRoutePath", () => {
  test("converts :param into {param}", () => {
    expect(normalizeRoutePath("/admin/users/:id")).toBe(
      "/admin/users/{id}",
    );
  });

  test("maps wildcard to not_found", () => {
    expect(normalizeRoutePath("/*")).toBe("not_found");
  });

  test("keeps static paths unchanged", () => {
    expect(normalizeRoutePath("/api/products")).toBe("/api/products");
  });
});

describe("classifyRequestKind", () => {
  test("classifies /api paths as api", () => {
    expect(classifyRequestKind("/api/products", "/api", "/system")).toBe("api");
  });

  test("classifies /system paths as system", () => {
    expect(classifyRequestKind("/system/health", "/api", "/system")).toBe(
      "system",
    );
    expect(classifyRequestKind("/system/metrics", "/api", "/system")).toBe(
      "system",
    );
  });

  test("classifies everything else as web", () => {
    expect(classifyRequestKind("/", "/api", "/system")).toBe("web");
    expect(classifyRequestKind("/admin/users", "/api", "/system")).toBe("web");
  });
});

describe("metrics registry", () => {
  beforeEach(() => {
    resetMetrics();
  });

  test("counter increments and renders Prometheus text", async () => {
    httpRequestsTotal.inc({
      method: "GET",
      path: "/api/products",
      status: "200",
      kind: "api",
    });

    const output = await renderMetrics();
    expect(output).toContain(
      'http_requests_total{method="GET",path="/api/products",status="200",kind="api"} 1',
    );
  });

  test("histogram records duration into cumulative buckets", async () => {
    httpRequestDurationMs.observe(
      { method: "GET", path: "/api/products", kind: "api" },
      14,
    );

    const output = await renderMetrics();
    expect(output).toMatch(
      /http_request_duration_ms_bucket\{[^}]*le="5"[^}]*\} 0/,
    );
    expect(output).toMatch(
      /http_request_duration_ms_bucket\{[^}]*le="25"[^}]*\} 1/,
    );
    expect(output).toContain(
      'http_request_duration_ms_count{method="GET",path="/api/products",kind="api"} 1',
    );
  });
});
