import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import { configApp } from "../../configs/app.config.ts";

/**
 * Middleware to handle static files and assets.
 * All public assets (static assets and compiled Vite artifacts) are served from ./public.
 */
export const setupStaticAssets = (app: Hono) => {
  // Only cache successfully served, content-hashed Vite assets indefinitely.
  if (configApp.isProduction()) {
    app.use("/build/assets/*", async (c, next) => {
      await next();
      const hashedAsset = /-[A-Za-z0-9_-]{8,}\.[A-Za-z0-9]+$/.test(c.req.path);
      if (hashedAsset && (c.res.status === 200 || c.res.status === 304)) {
        c.header("Cache-Control", "public, max-age=31536000, immutable");
      }
    });
  }

  // Serve all public assets from the single root ./public directory
  app.use("/*", serveStatic({ root: "./public" }));
};
