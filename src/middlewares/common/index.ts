import { Hono } from "hono";
import { requestId } from "hono/request-id";
import { compress } from "hono/compress";
import { secureHeaders } from "hono/secure-headers";
import { configApp } from "../../configs/app.config.ts";
import { configSecurity } from "../../configs/security.config.ts";
import { contextMiddleware } from "./context.middleware.ts";
import { requestLoggerMiddleware } from "./logger.middleware.ts";
import { metricsMiddleware } from "./metrics.middleware.ts";

/**
 * Register common middlewares shared by both API and Web
 */
export const setupCommonMiddlewares = (app: Hono) => {
  app.use("*", requestId());
  app.use("*", contextMiddleware);
  app.use("*", compress());
  app.use(
    "*",
    secureHeaders({
      // Full URL on same-origin requests keeps the Referer-based 303
      // fallback (inertia.util.ts) and csrfGuard's Origin/Referer layer
      // working; Hono's default `no-referrer` strips the header entirely.
      referrerPolicy: "strict-origin-when-cross-origin",
      // Production only — Vite HMR needs inline scripts and ws: connections.
      ...(configApp.isProduction()
        ? { contentSecurityPolicy: configSecurity.csp }
        : {}),
    }),
  );
  app.use("*", metricsMiddleware);
  app.use("*", requestLoggerMiddleware);
};

// Re-export common middlewares
export * from "./context.middleware.ts";
export * from "./logger.middleware.ts";
export * from "./metrics.middleware.ts";
export * from "./errorHandler.ts";
