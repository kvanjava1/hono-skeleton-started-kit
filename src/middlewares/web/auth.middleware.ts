import type { MiddlewareHandler } from "hono";
import { ROUTES } from "../../configs/routes.config.ts";
import { clearAuthUser, flashError, getAuthUser } from "../../utils/session.util.ts";
import { findActiveUser } from "../../services/admin/user.service.ts";

/**
 * Requires an authenticated admin session (plan D3). Anonymous visitors get
 * a flash message + redirect to the login page; works for both plain
 * browser navigations and Inertia XHR visits (a 303 redirect is part of the
 * Inertia protocol).
 *
 * The cookie claim is revalidated against the database on every request:
 * a deactivated or soft-deleted admin loses access immediately, not when
 * the session cookie expires.
 *
 * Requires `webSessionMiddleware` to have run first (wired at the web
 * router level).
 */
export const authGuard: MiddlewareHandler = async (c, next) => {
  const session = c.get("webSession");
  const userId = session ? getAuthUser(session) : null;
  if (userId === null) {
    flashError(c, "Please log in first");
    return c.redirect(ROUTES.WEB.ADMIN.LOGIN);
  }

  const user = await findActiveUser(userId);
  if (!user) {
    clearAuthUser(session);
    flashError(c, "Please log in first");
    return c.redirect(ROUTES.WEB.ADMIN.LOGIN);
  }

  await next();
};

/**
 * Inverse of `authGuard` for the login page: an already-authenticated user
 * has no business on /admin/login and is sent to the admin home instead.
 */
export const guestGuard: MiddlewareHandler = async (c, next) => {
  const session = c.get("webSession");
  if (session && getAuthUser(session) !== null) {
    return c.redirect(ROUTES.WEB.ADMIN.DASHBOARD);
  }
  await next();
};
