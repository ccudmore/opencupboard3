import prisma from "#lib/prisma.ts";
import type { Prisma } from "#prisma/client";
import { TIMEZONE } from "$app/env/private";
import { startOfLocalDay, todayLocal } from "#lib/server/reportStats.ts";
import { AUDIT_AREAS } from "#lib/server/audit.ts";

// The search behind Admin > Audit log. The filters come from the page's query string.

export const AUDIT_PAGE_SIZE = 50;

const ymd = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const addDays = (day: string, days: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const clip = (v: string | null, max: number) => (v ?? "").trim().slice(0, max);

export async function searchAudit(params: URLSearchParams) {
  const submitted = params.has("f");
  const today = todayLocal();
  // dates are inclusive and, until the filters are used, show the last 30 days
  const to = ymd(params.get("to")) || today;
  const from = ymd(params.get("from")) || (submitted ? "" : addDays(today, -30));
  const user = clip(params.get("user"), 100);
  const q = clip(params.get("q"), 100);
  const area = params.get("area") ?? "";
  const action = clip(params.get("action"), 100);
  const outcome = ["success", "failure", "denied"].includes(params.get("outcome") ?? "")
    ? (params.get("outcome") as string)
    : "";
  const page = Math.max(1, Math.min(10000, Number(params.get("page")) || 1));

  const and: Prisma.AuditLogWhereInput[] = [];
  and.push({ at: { lt: startOfLocalDay(to, 1)! } });
  if (from) and.push({ at: { gte: startOfLocalDay(from)! } });
  if (user)
    and.push({
      OR: [
        { actorName: { contains: user, mode: "insensitive" } },
        { actorEmail: { contains: user, mode: "insensitive" } },
        { actorId: user },
      ],
    });
  if (action) and.push({ action });
  else if (area in AUDIT_AREAS) and.push({ action: { startsWith: `${area}.` } });
  if (outcome) and.push({ outcome });
  if (q)
    and.push({
      OR: [
        { summary: { contains: q, mode: "insensitive" } },
        { entityLabel: { contains: q, mode: "insensitive" } },
        { entityId: q },
        { ip: { contains: q } },
        { action: { contains: q, mode: "insensitive" } },
      ],
    });
  const where: Prisma.AuditLogWhereInput = { AND: and };

  const [total, rows, actions] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: [{ at: "desc" }, { id: "desc" }],
      skip: (page - 1) * AUDIT_PAGE_SIZE,
      take: AUDIT_PAGE_SIZE,
    }),
    prisma.auditLog.groupBy({ by: ["action"], orderBy: { action: "asc" } }),
  ]);

  return {
    timeZone: TIMEZONE,
    filters: { from, to, user, q, area, action, outcome },
    areas: Object.entries(AUDIT_AREAS).map(([value, name]) => ({ value, name })),
    actions: actions.map((a) => a.action),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)),
    pageSize: AUDIT_PAGE_SIZE,
    rows: rows.map((r) => ({
      id: r.id,
      at: r.at.toISOString(),
      actorName: r.actorName,
      actorEmail: r.actorEmail,
      actorId: r.actorId,
      action: r.action,
      outcome: r.outcome,
      summary: r.summary,
      entityType: r.entityType,
      entityId: r.entityId,
      entityLabel: r.entityLabel,
      details: r.details === null ? null : JSON.stringify(r.details, null, 2),
      ip: r.ip,
      userAgent: r.userAgent,
    })),
  };
}
