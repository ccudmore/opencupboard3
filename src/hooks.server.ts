import { auth } from "#lib/server/auth.ts";
import { svelteKitHandler } from "better-auth/svelte-kit";
import { building } from "$app/env";
import prisma from "#lib/prisma.ts";
import { sequence, type Handle } from "@sveltejs/kit/hooks";
import { CSP_ENFORCE } from "$app/env/private";
import { BETTER_AUTH_URL } from "$app/env/private";
import { requestContext } from "#lib/server/requestContext.ts";
import { audit } from "#lib/server/audit.ts";

type RolePermission = { permissionId: string };
type RoleEntry = { role: { permissions: RolePermission[] } };

function uniquePermissionIds(data: RoleEntry[]): string[] {
  return [
    ...new Set(
      data.flatMap((d) => d.role.permissions.map((p) => p.permissionId)),
    ),
  ];
}

const CSP_HEADER = CSP_ENFORCE === "true"
  ? "Content-Security-Policy"
  : "Content-Security-Policy-Report-Only";

async function handleAuthentication({ event, resolve }: Parameters<Handle>[0]) {
  // don't touch the database for public content
  const path = event.url.pathname;
  if (path === "/healthz" || path.startsWith("/logo/")) {
    event.locals.user = null;
    event.locals.session = null;
    return resolve(event);
  }

  const authSession = await auth.api.getSession({
    headers: event.request.headers,
  });
  // An inactive user is treated as signed out, even if they still have a session
  if (authSession && authSession.user.status !== "INACTIVE") {
    const roleRows = await prisma.userRole.findMany({
      // permissions of an inactive role aren't given out
      where: { userId: authSession.user.id, role: { status: "ACTIVE" } },
      select: { role: { select: { name: true, id: true, permissions: true } } },
    });
    event.locals.user = {
      id: authSession.user.id,
      name: authSession.user.name,
      email: authSession.user.email,
      image: authSession.user.image ?? "",
      roles: roleRows.map((r) => r.role.name),
      permissions: uniquePermissionIds(roleRows),
    };
    event.locals.session = {
      id: authSession.session.id,
      expiresAt: authSession.session.expiresAt,
    };
    // lets the audit log say who did something
    const ctx = requestContext.getStore();
    if (ctx)
      ctx.actor = {
        id: authSession.user.id,
        name: authSession.user.name,
        email: authSession.user.email,
      };
  } else {
    event.locals.user = null;
    event.locals.session = null;
  }
  return resolve(event);
}
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org https://*.googleusercontent.com",
  "connect-src 'self' https://nominatim.openstreetmap.org https://api.maptiler.com https://challenges.cloudflare.com",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const handleSecurityHeaders: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);

  try {
    const h = response.headers;
    // X-Content-Type-Options, X-Frame-Options, Referrer-Policy and HSTS come from nginx.
    h.set(
      "Permissions-Policy",
      "camera=(self), microphone=(), geolocation=(), payment=()",
    );

    // Don't override a stricter CSP a route sets itself (the /logo route does).
    if (!h.has("Content-Security-Policy")) {
      h.set(CSP_HEADER, CSP);
    }
  } catch {
    // Some responses (for example ones passed through from fetch) have immutable headers.
  }

  return response;
};

const handleSecurityHeadersOld: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);

  try {
    const h = response.headers;
    h.set("X-Content-Type-Options", "nosniff");
    h.set("X-Frame-Options", "DENY");
    h.set("Referrer-Policy", "strict-origin-when-cross-origin");
    h.set(
      "Permissions-Policy",
      "camera=(self), microphone=(), geolocation=(), payment=()",
    );

    // Don't override a stricter CSP a route sets itself (the /logo route does).
    if (!h.has("Content-Security-Policy")) {
      h.set(CSP_HEADER, CSP);
    }

    // Only meaningful over HTTPS. nginx terminates TLS, so key off the public URL.
    if (BETTER_AUTH_URL?.startsWith("https://")) {
      h.set("Strict-Transport-Security", "max-age=31536000");
    }
  } catch {
    const headers = new Headers(response.headers);
    headers.set(
      "Permissions-Policy",
      "camera=(self), microphone=(), geolocation=(), payment=()",
    );
    if (!headers.has("Content-Security-Policy")) headers.set(CSP_HEADER, CSP);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return response;
};

// Authorization is now done in the +layout.server.ts at the route group level
/*
async function authorizationHandle({event, resolve} : {event:any, resolve:any}) {
    // Get the list of the names of all roles that have a permission to allow access to this path
    const rolesThatContainPathPermissions = (await prisma.permission.findMany({
        where: {
            protectedRoutes: {
                has: String(event.url.pathname).toLocaleLowerCase(),
            },
        },
        select: {
            roles: {
                select: { role: { select: { name: true,  } } }
            }
        }
    })).flatMap((item) => item.roles.map((role) => role.role.name));

    // static list of routes that will never need authentication
    const publicRoutes = ['/login', '/register', '/public' ] 

    // If the path has at least one role requirement & its not on the static public link, check if the user can access it
    if (rolesThatContainPathPermissions.length > 0 && ! publicRoutes.includes(event.url.pathname)) {
        if (event.locals.user == null) {
            // if the user isn't autenticated, redirect to authentication
            const redirectTo = encodeURIComponent(event.url.pathname + event.url.search);
            throw redirect(303, `/login?redirectTo=${redirectTo}`);
        } else {
            // if the user is authenticated, see if they have one of the roles that the path could use
            if (!haveCommonElement(rolesThatContainPathPermissions, event.locals.user.roles)) {        
                throw error(403, `This page requires one of "${rolesThatContainPathPermissions.join(",")}" permission`);
            }
        }
    }

    return resolve(event)
}
*/

// Everything below runs inside this, so the audit log can find out who and where without being passed the request.
const handleRequestContext: Handle = ({ event, resolve }) => {
  let ip: string | undefined;
  try {
    ip = event.getClientAddress();
  } catch {
    // not available while prerendering
  }
  return requestContext.run(
    { ip, userAgent: event.request.headers.get("user-agent") ?? undefined },
    async () => {
      const response = await resolve(event);
      if (response.status === 403) await auditRefused(event.request.method, event.url.pathname, ip);
      return response;
    },
  );
};

// A refused request (403): someone without the permission for a page or action, or a request the
// framework's own checks turned away. The same person, address and path is recorded at most once a
// minute, so a script hammering a page can't flood the log.
const recentRefusals = new Map<string, number>();
async function auditRefused(method: string, path: string, ip: string | undefined) {
  const ctx = requestContext.getStore();
  const key = `${ctx?.actor?.id ?? ""}|${ip ?? ""}|${method}|${path}`;
  const now = Date.now();
  if (now - (recentRefusals.get(key) ?? 0) < 60_000) return;
  recentRefusals.set(key, now);
  if (recentRefusals.size > 5000)
    for (const [k, t] of recentRefusals) if (now - t >= 60_000) recentRefusals.delete(k);
  await audit({
    action: "access.denied",
    outcome: "denied",
    summary: `${ctx?.actor?.name ?? "Someone who is not signed in"} was refused access to ${method} ${path}`,
    entityType: "path",
    entityLabel: path,
    details: { method, path },
  });
}

const handleBetterAuth: Handle = async ({ event, resolve }) => {
  return svelteKitHandler({ event, resolve, auth, building });
};

//export const handle: Handle = sequence(handleAuthentication, handleBetterAuth);
export const handle: Handle = sequence(
  handleRequestContext,
  handleSecurityHeaders,
  handleAuthentication,
  handleBetterAuth,
);
