import { Hono } from "hono";
import { cors } from "hono/cors";
import { configCors } from "../../configs/index.ts";
import { jsonOnlyMiddleware } from "./contentType.middleware.ts";

/**
 * Register API-specific middlewares with path filtering
 */
export const setupApiMiddlewares = (app: Hono) => {
  // 1. API CORS Configuration (Only for /api/*)
  // The allowlist is read per request (lazy config) so env changes and test
  // resets apply. An empty allowlist returns null = no CORS headers, i.e.
  // same-origin only — there is no wildcard default.
  app.use(
    "/api/*",
    cors({
      origin: (origin) => {
        const allowed = configCors.origin
          .split(",")
          .map((entry) => entry.trim())
          .filter(Boolean);
        return allowed.includes(origin) ? origin : null;
      },
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization"],
      maxAge: 86400,
    }),
  );

  // 2. Enforce JSON Content-Type (Only for /api/*)
  app.use("/api/*", jsonOnlyMiddleware);
};

// Re-export for easier access
export * from "./contentType.middleware.ts";
