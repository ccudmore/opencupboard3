import { audit } from "#lib/server/audit.ts";
import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { TIMEZONE } from "$app/env/private";
import { SHOW_HOUSEHOLD_SIZE } from "$app/env/public";
import prisma from "#lib/prisma.ts";
import { requirePermission, memberNeedsIdCheck } from "#lib/utils.ts";
import { calculateChildCount, calculateFamilySize } from "#lib/utils.ts";
import { HOLDS_APPOINTMENT } from "#lib/server/bookingActions.ts";
import { AppointmentBookingStatus } from "#prisma/enums";
import type { HouseholdMember } from "#lib/types/household.ts";

// "Summary Report": a printable sheet for a service date, one row per appointment with the household
// booked into it: a box to tick if they showed up, who they are, family size, children, whether it is
// their first booking, dietary needs, languages, notes, who needs ID renewed, and room to write.
// Like the chits it is a standalone page, so the menus don't print; the Print button (or Ctrl/Cmd+P)
// can also save it as a PDF.

// Long text is shortened so a row stays a sensible height; the full text is on the household page
const MAX_NOTES = 200;
const MAX_DIET = 120;

const esc = (s: string | null | undefined) =>
  (s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

const clip = (s: string, max: number) =>
  s.length > max ? s.slice(0, max).trimEnd() + "…" : s;

const oneLine = (s: string | null | undefined) =>
  (s ?? "").replace(/\s+/g, " ").trim();

export const GET: RequestHandler = async ({ locals, url, params }) => {
  requirePermission(locals?.user?.permissions, url, ["manage-appointments"]);
  const tz = TIMEZONE || "America/Toronto";

  const event = await prisma.event.findUnique({
    where: { id: params.eventId },
    select: {
      title: true,
      startTime: true,
      location: { select: { name: true } },
      appointments: {
        orderBy: { startTime: "asc" },
        select: {
          id: true,
          startTime: true,
          bookings: {
            where: {
              status: {
                in: [...HOLDS_APPOINTMENT, AppointmentBookingStatus.COMPLETE],
              },
            },
            take: 1,
            select: {
              household: {
                select: {
                  id: true,
                  dietaryRestrictions: true,
                  languagesSpoken: true,
                  notes: true,
                  members: {
                    select: {
                      firstName: true,
                      lastName: true,
                      isPrimary: true,
                      mustShowId: true,
                      birthYear: true,
                      idCheckDate: true,
                    },
                    orderBy: { createdAt: "asc" },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!event) throw error(404, "Service date not found");

  // A household is "first time" when it has no other booking (not cancelled, not a no-show) that was
  // for an earlier day. A booking nobody has marked complete yet still counts, so a returning
  // household isn't called new just because the earlier visit wasn't ticked off.
  const householdIds = [
    ...new Set(
      event.appointments.flatMap((a) =>
        a.bookings.map((b) => b.household.id),
      ),
    ),
  ];
  const earlier = householdIds.length
    ? await prisma.appointmentBookings.findMany({
        where: {
          householdId: { in: householdIds },
          status: {
            in: [...HOLDS_APPOINTMENT, AppointmentBookingStatus.COMPLETE],
          },
          OR: [
            { appointment: { startTime: { lt: event.startTime } } },
            { appointmentId: null, plannedStart: { lt: event.startTime } },
          ],
        },
        select: { householdId: true },
        distinct: ["householdId"],
      })
    : [];
  const returning = new Set(earlier.map((e) => e.householdId));

  const time = new Intl.DateTimeFormat("en-CA", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: tz,
  });
  const day = new Intl.DateTimeFormat("en-CA", {
    dateStyle: "full",
    timeZone: tz,
  });
  const dateText = day.format(event.startTime);
  const fullName = (m: { firstName: string; lastName: string }) =>
    `${m.firstName} ${m.lastName}`.trim();

  let booked = 0;
  let firstTimers = 0;
  let people = 0;
  const rows = event.appointments.map((a) => {
    const when = esc(time.format(a.startTime));
    const household = a.bookings[0]?.household;
    if (!household) {
      return `<tr class="open"><td class="time">${when}</td><td colspan="8">No household booked</td></tr>`;
    }
    booked++;
    const members = household.members;
    people += members.length;
    const asMembers = members as unknown as HouseholdMember[];
    const primary =
      members.filter((m) => m.isPrimary).map(fullName).join(" & ") ||
      "Unnamed household";
    const first = !returning.has(household.id);
    if (first) firstTimers++;
    // Judged on the day of the appointment: ID that runs out before then needs renewing too
    const needsId = members
      .filter((m) => memberNeedsIdCheck(m, a.startTime))
      .map(fullName);
    const languages = household.languagesSpoken.filter(Boolean).join(", ");
    const diet = household.dietaryRestrictions.filter(Boolean).join(", ");
    const notes = oneLine(household.notes);
    const line = (label: string, value: string) =>
      value
        ? `<div><span class="label">${esc(label)}:</span> ${esc(value)}</div>`
        : "";

    return `<tr>
  <td class="time">${when}</td>
  <td class="tick"><span class="box"></span></td>
  <td class="who"><strong>${esc(primary)}</strong>${first ? ' <span class="first">First time</span>' : ""}${
    needsId.length
      ? `<div class="id"><span class="label">ID renewal due:</span> ${esc(needsId.join(", "))}</div>`
      : ""
  }</td>
  ${SHOW_HOUSEHOLD_SIZE ? `<td class="n">${esc(calculateFamilySize(asMembers))}</td>` : ""}
  <td class="n">${members.length}</td>
  <td class="n">${calculateChildCount(asMembers)}</td>
  <td class="info">${line("Dietary", clip(diet, MAX_DIET))}${line("Languages spoken", languages)}${line("Notes", clip(notes, MAX_NOTES))}</td>
  <td class="write"></td>
</tr>`;
  });
  const open = event.appointments.length - booked;

  const head = `<thead><tr><th>Time</th><th class="tick">Showed up</th><th>Household</th>${
    SHOW_HOUSEHOLD_SIZE ? '<th class="n">Family size</th>' : ""
  }<th class="n">People</th><th class="n">Children</th><th>Dietary, languages, notes</th><th class="write">Notes</th></tr></thead>`;
  const summary = `${booked} booked ${booked === 1 ? "household" : "households"} (${people} ${people === 1 ? "person" : "people"}), ${firstTimers} first time${open > 0 ? `, ${open} appointment${open === 1 ? "" : "s"} open` : ""}.`;

  const title = `Summary: ${event.title ?? "Service date"}, ${dateText}`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  @page { size: letter landscape; margin: 0.4in; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #111; background: #f3f4f6; }
  .bar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 12px 16px; background: #fff; border-bottom: 1px solid #d1d5db; }
  .bar h1 { font-size: 16px; margin: 0; flex: 1; }
  .bar button { font: inherit; padding: 8px 16px; border: 0; border-radius: 6px; background: #1f2937; color: #fff; cursor: pointer; }
  .page { width: 10.2in; max-width: 100%; margin: 16px auto; background: #fff; padding: 0.3in; box-shadow: 0 1px 4px rgba(0,0,0,.15); }
  h2 { font-size: 20px; margin: 0 0 2px; }
  .sub { margin: 0 0 12px; color: #374151; }
  table { border-collapse: collapse; width: 100%; font-size: 12px; line-height: 1.3; }
  th, td { text-align: left; padding: 6px 6px; border-bottom: 1px solid #9ca3af; vertical-align: top; }
  th { border-bottom: 2px solid #111; font-size: 10.5px; text-transform: uppercase; letter-spacing: .03em; vertical-align: bottom; }
  tbody tr { break-inside: avoid; height: 0.75in; }
  .time { white-space: nowrap; font-weight: 700; font-size: 14px; }
  .tick { text-align: center; width: 0.65in; }
  .box { display: inline-block; width: 0.24in; height: 0.24in; border: 1.5px solid #111; border-radius: 3px; }
  .who { width: 2in; font-size: 13px; }
  .n { text-align: center; width: 0.6in; }
  .info { width: 2.6in; overflow-wrap: anywhere; }
  .write { width: 2.2in; border-left: 1px solid #9ca3af; }
  .label { font-weight: 600; }
  .first { display: inline-block; margin-left: 4px; padding: 0 5px; border: 1.5px solid #111; border-radius: 4px; font-size: 10px; font-weight: 700; text-transform: uppercase; }
  .id { margin-top: 3px; padding: 1px 5px; border: 1.5px solid #111; border-radius: 4px; font-size: 11.5px; }
  tr.open td { color: #6b7280; height: 0.4in; vertical-align: middle; }
  tr.open { height: 0.4in; }
  @media print {
    body { background: #fff; }
    .bar { display: none; }
    .page { margin: 0; box-shadow: none; width: auto; padding: 0; }
    thead { display: table-header-group; }
  }
</style></head>
<body>
<div class="bar"><h1>${esc(title)}</h1><button type="button" onclick="window.print()">Print or save as PDF</button></div>
<div class="page">
  <h2>${esc(event.title ?? "Service date")}: summary</h2>
  <p class="sub">${esc(dateText)}${event.location?.name ? ` · ${esc(event.location.name)}` : ""}<br>${esc(summary)}</p>
  ${
    event.appointments.length
      ? `<table>${head}<tbody>${rows.join("\n")}</tbody></table>`
      : "<p>This service date has no appointments yet.</p>"
  }
</div>
</body></html>`;

  await audit({
    action: "report.service-summary",
    summary: `Created the summary report (client names, dietary needs and notes) for the service date on ${event.startTime.toISOString().slice(0, 10)}`,
    entityType: "event",
    entityId: params.eventId,
    entityLabel: event.title ?? event.startTime.toISOString().slice(0, 10),
  });
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
};
