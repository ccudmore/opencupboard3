import prisma from "#lib/prisma.ts";
import type { Prisma } from "#prisma/client";
import { requestContext } from "#lib/server/requestContext.ts";

// The audit log: one row for each key or sensitive operation. See Admin > Audit log.
// Call `await audit({...})` after the operation has succeeded (or, for a refused or failed attempt,
// with outcome "failure" or "denied"). It never throws: a problem writing the log is reported on the
// server console and the operation itself carries on.

export type AuditOutcome = "success" | "failure" | "denied";

export type AuditInput = {
  /** area.verb, for example "user.status". The part before the dot groups entries in the search. */
  action: string;
  /** A sentence a person can read, for example "Switched off the account for Jo Smith" */
  summary: string;
  outcome?: AuditOutcome;
  entityType?: string;
  entityId?: string | null;
  /** A name for the thing acted on, as it is now (it is kept even if the thing is later renamed or deleted) */
  entityLabel?: string | null;
  /** Anything else worth keeping. Never put passwords or tokens here: values under keys that look like them are removed. */
  details?: unknown;
  /** Normally the signed-in user of the current request. Give it for actions with no signed-in user (the public pages) */
  actor?: { id?: string | null; name?: string | null; email?: string | null } | null;
  ip?: string | null;
  userAgent?: string | null;
};

const SECRET_KEY = /password|passwd|token|secret|authorization|cookie/i;
const MAX_DETAILS = 8000; // characters of JSON

/** Copies a value for storing: removes secrets, shortens long text, and makes sure it is plain JSON. */
function clean(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value.length > 500 ? `${value.slice(0, 500)}…` : value;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  if (depth > 5) return "…";
  if (Array.isArray(value)) return value.slice(0, 100).map((v) => clean(v, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>))
      out[k] = SECRET_KEY.test(k) ? "[removed]" : clean(v, depth + 1);
    return out;
  }
  return String(value);
}

const short = (s: string | null | undefined, max: number) =>
  s ? (s.length > max ? `${s.slice(0, max)}…` : s) : null;

export async function audit(input: AuditInput): Promise<void> {
  try {
    const ctx = requestContext.getStore();
    const actor =
      input.actor === undefined ? ctx?.actor : input.actor; // null means "no signed-in user"
    let details: Prisma.InputJsonValue | undefined;
    if (input.details !== undefined && input.details !== null) {
      const cleaned = clean(input.details);
      details =
        JSON.stringify(cleaned).length > MAX_DETAILS
          ? { truncated: true }
          : (cleaned as Prisma.InputJsonValue);
    }
    await prisma.auditLog.create({
      data: {
        action: short(input.action, 100) ?? "unknown",
        outcome: input.outcome ?? "success",
        summary: short(input.summary, 500) ?? "",
        entityType: short(input.entityType, 60),
        entityId: short(input.entityId, 100),
        entityLabel: short(input.entityLabel, 200),
        actorId: short(actor?.id, 100),
        actorName: short(actor?.name, 200),
        actorEmail: short(actor?.email, 254),
        details,
        ip: short(input.ip ?? ctx?.ip, 64),
        userAgent: short(input.userAgent ?? ctx?.userAgent, 300),
      },
    });
  } catch (err) {
    console.error("Could not write the audit log", err);
  }
}

/** The areas of the audit log, for the search filter. The part of an action before the dot. */
export const AUDIT_AREAS: Record<string, string> = {
  auth: "Sign-in and passwords",
  access: "Refused access",
  user: "Users",
  role: "Roles and permissions",
  volunteer: "Volunteers",
  household: "Households",
  booking: "Bookings and appointments",
  event: "Events and service dates",
  expense: "Expenses",
  inventory: "Inventory",
  contact: "Contacts",
  config: "Settings",
  report: "Reports and exports",
};
