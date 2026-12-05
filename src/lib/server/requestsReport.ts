import prisma from "#lib/prisma.ts";
import { TIMEZONE } from "$app/env/private";
import { DatedRequestStatus } from "#prisma/enums";
import { datedRequestTypes } from "#lib/datedRequestTypes.ts";
import { startOfLocalDay, todayLocal } from "#lib/server/reportStats.ts";

/** Prayer requests are private: they show only the initials of the household's primary members. */
export const isPrayerType = (type: string | null | undefined) =>
  /^prayer/i.test((type ?? "").trim());

const NO_TYPE = "(no type)";
export const MAX_ROWS = 2000;

const initials = (first: string, last: string) =>
  `${[...first.trim()][0] ?? ""}${[...last.trim()][0] ?? ""}`.toUpperCase();

function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type RequestRow = {
  id: string;
  date: string;
  type: string;
  status: DatedRequestStatus | null;
  /** Primary members' names, or their initials for a prayer request */
  who: string;
  /** For linking to the household; never set for prayer requests */
  householdId: string | null;
  text: string;
};

/** The filters come from the page's query string. Without `f` (the form wasn't submitted) the default dates apply. */
export async function requestsReport(params: URLSearchParams) {
  const submitted = params.has("f");

  // types: configured ones, plus any still on requests that are no longer configured
  const used = await prisma.datedRequest.findMany({
    distinct: ["type"],
    select: { type: true },
  });
  const allTypes = [...datedRequestTypes.map((t) => t.name)];
  for (const u of used) {
    const name = u.type?.trim() || NO_TYPE;
    if (!allTypes.some((t) => t.toLowerCase() === name.toLowerCase())) allTypes.push(name);
  }
  // one type at a time; nothing is chosen until the person picks one
  const type = params.get("type") ?? "";
  const chosen = allTypes.includes(type) ? [type] : [];

  const statusParam = params.get("status");
  // Active unless the person chose otherwise
  const status: "ALL" | DatedRequestStatus =
    statusParam === "CLOSED" ? "CLOSED" : statusParam === "ALL" ? "ALL" : "ACTIVE";

  // dates are inclusive and default to the last 90 days
  const today = todayLocal();
  const valid = (v: string | null) => (v && startOfLocalDay(v) ? v : null);
  const to = valid(params.get("to")) ?? today;
  const from = valid(params.get("from")) ?? (submitted ? "" : addDays(today, -90));
  const start = from ? startOfLocalDay(from) : null;
  const end = startOfLocalDay(to, 1);

  const includeNoType = chosen.includes(NO_TYPE);
  const rows = chosen.length
    ? await prisma.datedRequest.findMany({
        where: {
          ...(status === "ALL" ? {} : { status }),
          createdAt: { ...(start ? { gte: start } : {}), ...(end ? { lt: end } : {}) },
          OR: [
            ...chosen
              .filter((t) => t !== NO_TYPE)
              .map((t) => ({ type: { equals: t, mode: "insensitive" as const } })),
            ...(includeNoType ? [{ type: null }, { type: "" }] : []),
          ],
        },
        orderBy: { createdAt: "desc" },
        take: MAX_ROWS + 1,
        select: {
          id: true,
          type: true,
          status: true,
          requestText: true,
          createdAt: true,
          household: {
            select: {
              id: true,
              members: {
                where: { isPrimary: true },
                orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
                select: { firstName: true, lastName: true },
              },
            },
          },
        },
      })
    : [];

  const truncated = rows.length > MAX_ROWS;
  const result: RequestRow[] = rows.slice(0, MAX_ROWS).map((r) => {
    const prayer = isPrayerType(r.type);
    const members = r.household.members;
    return {
      id: r.id,
      date: r.createdAt.toLocaleDateString("en-CA", { timeZone: TIMEZONE }),
      type: r.type?.trim() || NO_TYPE,
      status: r.status,
      // names are only put in the data for the page when they may be shown
      who: members.length
        ? members
            .map((m) =>
              prayer
                ? initials(m.firstName, m.lastName)
                : `${m.firstName} ${m.lastName}`.trim(),
            )
            .join(prayer ? ", " : "; ")
        : "",
      householdId: prayer ? null : r.household.id,
      text: r.requestText ?? "",
    };
  });

  return { allTypes, type: chosen[0] ?? "", chosen, status, from, to, rows: result, truncated, max: MAX_ROWS };
}
