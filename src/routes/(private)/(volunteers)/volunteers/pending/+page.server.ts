import type { Actions, PageServerLoad } from "./$types";
import { fail } from "@sveltejs/kit";
import { TIMEZONE } from "$app/env/private";
import prisma from "#lib/prisma.ts";
import { requirePermission } from "#lib/utils.ts";
import { isMailConfigured } from "#lib/server/email/mailer.ts";
import { readAvailability } from "#lib/formschemas/volunteer.ts";
import {
  approveApplicant,
  rejectApplicant,
} from "#lib/server/volunteerAccounts.ts";

const PERMISSION = ["manage-volunteers"];

export const load: PageServerLoad = async ({ locals, url }) => {
  requirePermission(locals?.user?.permissions, url, PERMISSION);
  const rows = await prisma.volunteer.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "asc" },
    include: { skills: { select: { role: { select: { name: true } } } } },
  });

  // Is there already a login or a volunteer with an applicant's email?
  const emails = rows.map((r) => r.applicantEmail).filter((e): e is string => !!e);
  const users = emails.length
    ? await prisma.user.findMany({
        where: { OR: emails.map((e) => ({ email: { equals: e, mode: "insensitive" as const } })) },
        select: { email: true, status: true, volunteer: { select: { id: true } } },
      })
    : [];

  return {
    timeZone: TIMEZONE,
    emailEnabled: isMailConfigured(),
    applicants: rows.map((r) => {
      const user = users.find(
        (u) => u.email.toLowerCase() === (r.applicantEmail ?? "").toLowerCase(),
      );
      return {
        id: r.id,
        name: `${r.firstName} ${r.lastName}`.trim(),
        email: r.applicantEmail ?? "",
        phone: r.phone1 ?? "",
        address: [r.street, r.city, r.postalCode].filter(Boolean).join(", "),
        skills: r.skills.map((s) => s.role.name).sort(),
        availability: readAvailability(r.availability),
        note: r.applicationNote ?? "",
        languages: r.languages,
        answers: Array.isArray(r.applicationAnswers)
          ? (r.applicationAnswers as { key?: unknown; label?: unknown; answer?: unknown }[])
              .filter((a) => typeof a?.label === "string" && typeof a?.answer === "string")
              .map((a) => ({ label: String(a.label), answer: String(a.answer) }))
          : [],
        appliedAt: r.createdAt,
        // what an existing login with that email means for approving
        account: !user
          ? null
          : user.volunteer
            ? ("volunteer" as const)
            : user.status === "INACTIVE"
              ? ("inactive" as const)
              : ("user" as const),
      };
    }),
  };
};

const text = (data: FormData, key: string) => String(data.get(key) ?? "");

export const actions: Actions = {
  approve: async ({ request, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, PERMISSION);
    const data = await request.formData();
    const r = await approveApplicant(
      text(data, "volunteerId"),
      locals.user?.id,
      text(data, "sendInvite") === "true",
    );
    return r.ok
      ? { invite: r.invite, inviteMessage: r.inviteMessage ?? "" }
      : fail(r.status, { message: r.message });
  },

  reject: async ({ request, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, PERMISSION);
    const data = await request.formData();
    const r = await rejectApplicant(
      text(data, "volunteerId"),
      text(data, "reason"),
      locals.user?.id,
    );
    return r.ok ? { success: true } : fail(r.status, { message: r.message });
  },
};
