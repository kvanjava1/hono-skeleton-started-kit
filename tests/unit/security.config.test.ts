import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  configSecurity,
  THEME_PREPAINT_SCRIPT,
} from "../../src/configs/security.config.ts";

/**
 * Independent copy of the theme pre-paint script as rendered by the Inertia
 * shell. If THEME_PREPAINT_SCRIPT drifts from what AppShell.tsx embeds, the
 * CSP hash no longer matches and the script is blocked in production — this
 * test fails first so the change is forced to be deliberate.
 */
const SHELL_SCRIPT = `if (localStorage.theme !== 'light') document.documentElement.classList.add('dark');`;

describe("security config (CSP)", () => {
  test("script-src allows the shell's theme script by SHA-256 hash", () => {
    const hash = createHash("sha256").update(SHELL_SCRIPT).digest("base64");
    expect(THEME_PREPAINT_SCRIPT).toBe(SHELL_SCRIPT);
    expect(configSecurity.csp.scriptSrc).toContain(`'sha256-${hash}'`);
  });

  test("scripts stay locked to self + hash (no unsafe-inline)", () => {
    expect(configSecurity.csp.defaultSrc).toBe("'self'");
    expect(configSecurity.csp.scriptSrc).not.toContain("'unsafe-inline'");
    expect(configSecurity.csp.objectSrc).toBe("'none'");
    expect(configSecurity.csp.frameAncestors).toBe("'self'");
  });
});
