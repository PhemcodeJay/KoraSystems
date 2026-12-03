import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

/**
 * Route gate for the unified Kora app.
 *
 * Checks only for a valid signed cookie (edge-safe, no DB). The authoritative
 * role check runs server-side in each layout via requireRole(...), so a
 * signed-in user with the wrong role gets a redirect/403 there rather than a
 * silent bounce here.
 *
 * Also assigns every request a correlation ID (`X-Request-ID`) so support and
 * logs can trace a request end to end, and rate-limits login POSTs to slow
 * brute-force / credential-stuffing attacks.
 *
 * Public: the landing page (/), sign-in (/login), registration (/register),
 * their API routes, and the PWA/metadata files. Everything else needs a
 * session cookie; without one the visitor is sent to /login with `next` set
 * so sign-in can bounce them back.
 */

// Login rate limit: LOGIN_MAX_ATTEMPTS per LOGIN_WINDOW_MS per IP.
// Single-process memory only — behind a load balancer this must be backed by
// a shared store (Redis) so the limit is enforced across instances.
const LOGIN_WINDOW_MS = 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;
const loginAttempts = new Map<string, { count: number; first: number }>();

function pruneLoginAttempts() {
  const now = Date.now();
  for (const [key, value] of loginAttempts.entries()) {
    if (now - value.first > LOGIN_WINDOW_MS) loginAttempts.delete(key);
  }
}
setInterval(pruneLoginAttempts, LOGIN_WINDOW_MS);

function loginRateKey(request: NextRequest): string | null {
  if (
    request.nextUrl.pathname !== "/api/auth/login" ||
    request.method !== "POST"
  ) {
    return null;
  }
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return `login:${ip}`;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Correlation ID: echo the client's or mint one, stamped on the request and
  // every response so a request can be traced through logs and support.
  const correlationId =
    request.headers.get("x-request-id") ?? randomUUID();
  request.headers.set("x-request-id", correlationId);

  // Rate-limit login POSTs.
  const key = loginRateKey(request);
  if (key) {
    const now = Date.now();
    let entry = loginAttempts.get(key);
    if (!entry || now - entry.first > LOGIN_WINDOW_MS) {
      entry = { count: 1, first: now };
      loginAttempts.set(key, entry);
    } else {
      entry.count += 1;
      if (entry.count > LOGIN_MAX_ATTEMPTS) {
        const response = NextResponse.json(
          { error: "Too many login attempts. Try again later." },
          { status: 429 },
        );
        response.headers.set("x-request-id", correlationId);
        response.headers.set(
          "retry-after",
          String(Math.ceil(LOGIN_WINDOW_MS / 1000)),
        );
        return response;
      }
    }
  }

  // Public: landing, sign-in, registration and their API.
  if (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname.startsWith("/api/auth/") ||
    // Safaricom Daraja posts the STK result here from its own infrastructure,
    // with no browser session and no cookie (see
    // app/api/mpesa/callback/route.ts for why it cannot be authenticated).
    // Running it through this gate would 307 it to /login, so Daraja would
    // receive the sign-in HTML instead of the `ResultCode` ack and retry the
    // payment result forever while no pending transaction ever settles.
    pathname === "/api/mpesa/callback"
  ) {
    const response = NextResponse.next();
    response.headers.set("x-request-id", correlationId);
    return response;
  }

  const token = request.cookies.get("kora_session")?.value;
  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", pathname);
    const response = NextResponse.redirect(url);
    response.headers.set("x-request-id", correlationId);
    return response;
  }

  const response = NextResponse.next();
  response.headers.set("x-request-id", correlationId);
  return response;
}

export const config = {
  /**
   * Skip Next internals, static assets and the file-based metadata routes.
   *
   * icon.svg, apple-icon.png, manifest.webmanifest and opengraph-image are
   * served by Next's own handlers; if middleware claimed them, an
   * unauthenticated visitor would get a 307 to /login (HTML) instead of the
   * image, and browsers would cache HTML as the favicon.
   *
   * Anything with a file extension is treated as a static asset.
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest|opengraph-image|robots|sitemap|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
