import { createHash } from "node:crypto";
import { createLazyConfig } from "./app.config.ts";

/**
 * Inline pre-paint theme script embedded by the Inertia root shell
 * (resources/views/inertia/AppShell.tsx). Lives here so the CSP hash is
 * computed from the exact same string the shell renders — editing the
 * script in only one place would silently break it under CSP.
 */
export const THEME_PREPAINT_SCRIPT = `if (localStorage.theme !== 'light') document.documentElement.classList.add('dark');`;

export interface ConfigSecurity {
  /**
   * CSP directives for hono/secure-headers (camelCase keys are converted to
   * kebab-case by the middleware). Applied in production only — Vite HMR in
   * development needs inline scripts, eval, and ws: connections.
   */
  csp: Record<string, string | string[]>;
}

const { proxy: configSecurity, reset: resetConfigSecurity } = createLazyConfig(
  (): ConfigSecurity => ({
    csp: {
      defaultSrc: "'self'",
      // Compiled bundles are same-origin; the only inline script is the
      // theme pre-paint, allowed by hash — no 'unsafe-inline' for scripts.
      scriptSrc: [
        "'self'",
        `'sha256-${createHash("sha256").update(THEME_PREPAINT_SCRIPT).digest("base64")}'`,
      ],
      // Svelte/Tailwind inject inline <style> tags and style attributes.
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
      fontSrc: "'self'",
      connectSrc: "'self'",
      objectSrc: "'none'",
      frameAncestors: "'self'",
      baseUri: "'self'",
      formAction: "'self'",
    },
  }),
);

export { configSecurity, resetConfigSecurity };
