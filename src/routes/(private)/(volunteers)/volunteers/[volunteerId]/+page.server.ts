import { audit } from "#lib/server/audit.ts";
import { eventPlace } from "#lib/eventLocation.ts";
import type { Actions, PageServerLoad } from "./$types";
import { error, fail, redirect } from "@sveltejs/kit";
import { superValidate, message } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";
import type { Prisma } from "#prisma/client";
import prisma from "#lib/prisma.ts";
import { getRoleMap, getSkillRoles } from "#lib/server/eventConfig.ts";
import { requirePermission } from "#lib/utils.ts";
import {
  volunteerSchema,
  readAvailability,
  readTrainingCourses,
} from "#lib/formschemas/volunteer.ts";
import {
  ALLOWED_EXTENSIONS,
  identifyDocument,
  cleanFileName,
  maxUploadBytes,
} from "#lib/server/documentTypes.ts";
import { EventStatus } from "#prisma/enums";
import {
  accountInfo,
  syncUserName,
  changeEmail,
  archiveVolunteer,
  unarchiveVolunteer,
  deleteVolunteer,
  approveApplicant,
  rejectApplicant,
} from "#lib/server/volunteerAccounts.ts";
import { sendAccountLink } from "#lib/server/accountLinks.ts";
import { isMailConfigured } from "#lib/server/email/mailer.ts";
import {
  createAssignment,
  updateAssignment,
  deleteAssignment,
  previewAssignmentEmail,
  sendAssignmentMessage,
} from "#lib/server/assignmentActions.ts";

/** Most documents one volunteer can have. */
const MAX_DOCUMENTS = 25;

/** The sign-up answers saved as JSON, read defensively. */
const readAnswers = (json: unknown) =>
  Array.isArray(json)
    ? json.filter(
        (a): a is { key: string; label: string; answer: string } =>
          !!a &&
          typeof a.key === "string" &&
          typeof a.label === "string" &&
          typeof a.answer === "string",
      )
    : [];

const volunteerName = async (id: string) => {
  const v = await prisma.volunteer.findUnique({
    where: { id },
    select: { firstName: true, lastName: true },
  });
  return v ? `${v.firstName} ${v.lastName}`.trim() : null;
};

const uploadSettings = () => ({
  accept: ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(","),
  maxMb: Math.round(maxUploadBytes() / 1024 / 1024),
});

export const load: PageServerLoad = async ({ params, locals, url }) => {
  requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);

  const volunteer = await prisma.volunteer.findUnique({
    where: { id: params.volunteerId },
    include: {
      _count: { select: { assignments: true } },
      skills: { select: { role: { select: { name: true } } } },
      documents: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          size: true,
          contentType: true,
          createdAt: true,
        },
      },
    },
  });
  if (!volunteer) throw error(404, "Volunteer not found");

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const {
    availability,
    trainingCourses,
    attachments: _links,
    applicationAnswers,
    documents,
    userId,
    skills,
    ...rest
  } = volunteer;
  const form = await superValidate(
    {
      ...rest,
      skills: skills.map((s) => s.role.name).sort(),
      availability: readAvailability(availability),
      trainingCourses: readTrainingCourses(trainingCourses),
    },
    zod4(volunteerSchema),
  );

  // Everything this volunteer is assigned to, most recent event first
  const assignments = (
    await prisma.volunteerAssignments.findMany({
      where: { volunteerId: volunteer.id },
      include: {
        event: { include: { location: true, category: true } },
        role: { select: { name: true } },
      },
      orderBy: { event: { startTime: "desc" } },
    })
  ).map((a) => ({
    id: a.id,
    eventId: a.eventId,
    title: a.event.title ?? a.event.category.name,
    type: a.event.category.name,
    startTime: a.event.startTime,
    endTime: a.event.endTime,
    location: eventPlace(a.event),
    role: a.role?.name ?? "",
    status: a.status,
    confirmations: a.confirmations,
    reminders: a.reminders,
    cancellations: a.cancellations,
  }));

  // An applicant who is not approved yet: what they answered, and whether their email already has a login
  const pending = volunteer.status === "PENDING";
  const answers = readAnswers(applicationAnswers);
  const existing =
    pending && volunteer.applicantEmail
      ? await prisma.user.findFirst({
          where: { email: { equals: volunteer.applicantEmail, mode: "insensitive" } },
          select: { status: true, volunteer: { select: { id: true } } },
        })
      : null;

  return {
    form,
    status: volunteer.status,
    answers,
    legacyNote: volunteer.applicationNote ?? "",
    existingAccount: !existing
      ? null
      : existing.volunteer
        ? ("volunteer" as const)
        : existing.status === "INACTIVE"
          ? ("inactive" as const)
          : ("user" as const),
    account: userId ? await accountInfo(userId) : null,
    assignments,
    events: await eventsToChooseFrom(),
    // the roles offered by each type of event, and the roles a volunteer can have the skill for
    eventRoles: Object.fromEntries(await getRoleMap()),
    skillRoles: await getSkillRoles(),
    emailEnabled: isMailConfigured(),
    assignmentCount: assignments.length,
    documents,
    ...uploadSettings(),
  };
};

/**
 * Events a volunteer can be added to: those from a year ago on that aren't cancelled.
 * Upcoming ones first (soonest first), then past ones (most recent first).
 */
async function eventsToChooseFrom() {
  const now = new Date();
  const yearAgo = new Date(now);
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);

  const events = await prisma.event.findMany({
    where: { status: EventStatus.ACTIVE, startTime: { gte: yearAgo } },
    include: {
      location: { select: { name: true } },
      category: { select: { name: true } },
    },
    orderBy: { startTime: "asc" },
    take: 1000,
  });
  const rows = events.map((e) => ({
    id: e.id,
    title: e.title ?? e.category.name,
    type: e.category.name,
    startTime: e.startTime,
    endTime: e.endTime,
    location: eventPlace(e),
  }));
  const upcoming = rows.filter((e) => e.startTime >= now);
  const past = rows.filter((e) => e.startTime < now).reverse();
  return [...upcoming, ...past];
}

export const actions: Actions = {
  /** Saves the volunteer's profile. Volunteers are added at /volunteers/new. */
  save: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);

    const form = await superValidate(request, zod4(volunteerSchema));
    if (!form.valid) return fail(400, { form });

    const { availability, trainingCourses, skills, applicantEmail, ...fields } =
      form.data;
    // the sign-up email and answer belong to an application: they only change while it is pending
    const current = await prisma.volunteer.findUnique({
      where: { id: params.volunteerId },
      select: { status: true },
    });
    const pendingFields =
      current?.status === "PENDING" ? { applicantEmail } : {};
    // skills are roles, stored by id
    const skillRoles = await prisma.eventRole.findMany({
      where: { name: { in: skills } },
      select: { id: true },
    });
    if (skillRoles.length !== new Set(skills).size)
      return message(form, "One of the skills is not a known role.", {
        status: 400,
      });
    const data = {
      ...fields,
      ...pendingFields,
      skills: {
        deleteMany: {},
        create: skillRoles.map((r) => ({ roleId: r.id })),
      },
      availability: availability as Prisma.InputJsonValue,
      trainingCourses: trainingCourses as Prisma.InputJsonValue,
    };

    try {
      await prisma.volunteer.update({
        where: { id: params.volunteerId },
        data,
      });
      await syncUserName(params.volunteerId);
    } catch (err) {
      if ((err as { code?: string }).code === "P2025") {
        return message(form, "This volunteer no longer exists.", {
          status: 404,
        });
      }
      console.error(err);
      return message(form, "Could not save the volunteer. Please try again.", {
        status: 500,
      });
    }
    return message(form, "Saved");
  },

  /** Removes the volunteer profile, their assignments and documents. The login is kept (see deleteVolunteer). */
  delete: async ({ params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    const r = await deleteVolunteer(params.volunteerId);
    if (!r.ok) return fail(r.status, { message: r.message });
    throw redirect(303, "/volunteers");
  },

  /** Approves an application: creates the login and makes them an active volunteer. */
  approve: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    const data = await request.formData();
    const r = await approveApplicant(
      params.volunteerId,
      locals.user?.id,
      String(data.get("sendInvite") ?? "") === "true",
    );
    return r.ok
      ? { invite: r.invite, inviteMessage: r.inviteMessage ?? "" }
      : fail(r.status, { message: r.message });
  },

  /** Declines an application (it is archived). */
  reject: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    const r = await rejectApplicant(
      params.volunteerId,
      String((await request.formData()).get("reason") ?? ""),
      locals.user?.id,
    );
    return r.ok ? { success: true } : fail(r.status, { message: r.message });
  },

  /** Hides the volunteer from lists and pickers; see archiveVolunteer. */
  archive: async ({ params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    const r = await archiveVolunteer(params.volunteerId);
    return r.ok
      ? { success: true, loginDisabled: r.loginDisabled }
      : fail(r.status, { message: r.message });
  },

  unarchive: async ({ params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    const r = await unarchiveVolunteer(params.volunteerId);
    return r.ok ? { success: true } : fail(r.status, { message: r.message });
  },

  /** Emails the volunteer a link to choose a password (kind: invite, 7 days) or reset it (kind: reset, 1 hour). */
  sendLink: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    const kind = String((await request.formData()).get("kind") ?? "");
    if (kind !== "invite" && kind !== "reset")
      return fail(400, { message: "Unknown message type." });
    const v = await prisma.volunteer.findUnique({
      where: { id: params.volunteerId },
      select: { userId: true },
    });
    if (!v) return fail(404, { message: "This volunteer no longer exists." });
    if (!v.userId) return fail(409, { message: "This person has no login yet." });
    const r = await sendAccountLink(v.userId, kind);
    return r.ok ? { success: true } : fail(r.status, { message: r.message });
  },

  changeEmail: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    const r = await changeEmail(
      params.volunteerId,
      String((await request.formData()).get("email") ?? ""),
    );
    return r.ok ? { success: true } : fail(r.status, { message: r.message });
  },

  /** Stores an uploaded file for this volunteer. */
  uploadDocument: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);

    const file = (await request.formData()).get("file");
    if (!(file instanceof File) || file.size === 0)
      return fail(400, { message: "Choose a file to upload." });
    if (file.size > maxUploadBytes()) {
      return fail(413, {
        message: `That file is larger than ${uploadSettings().maxMb} MB.`,
      });
    }

    const volunteer = await prisma.volunteer.findUnique({
      where: { id: params.volunteerId },
      select: { id: true, _count: { select: { documents: true } } },
    });
    if (!volunteer)
      return fail(404, { message: "This volunteer no longer exists." });
    if (volunteer._count.documents >= MAX_DOCUMENTS) {
      return fail(400, {
        message: `A volunteer can have up to ${MAX_DOCUMENTS} documents.`,
      });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const name = cleanFileName(file.name);
    const type = identifyDocument(name, bytes);
    if (!type) {
      return fail(400, {
        message: `That file type isn't allowed, or the file doesn't match its name. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}.`,
      });
    }

    try {
      await prisma.volunteerDocument.create({
        data: {
          volunteerId: volunteer.id,
          name,
          contentType: type.contentType,
          size: bytes.byteLength,
          content: bytes,
          createdBy: locals.user?.id ?? "system",
        },
      });
    } catch (err) {
      console.error(err);
      return fail(500, {
        message: "Could not store the file. Please try again.",
      });
    }
    await audit({
      action: "volunteer.document-upload",
      summary: `Uploaded the document ${name} for a volunteer`,
      entityType: "volunteer",
      entityId: volunteer.id,
      entityLabel: await volunteerName(volunteer.id),
      details: { file: name, bytes: bytes.byteLength, type: type.contentType },
    });
    return { uploaded: true };
  },

  /** Deletes one of this volunteer's documents, and its file. */
  deleteDocument: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);

    const documentId = String(
      (await request.formData()).get("documentId") ?? "",
    );
    // both ids must match, so a document can't be deleted through another volunteer's page
    const doc = await prisma.volunteerDocument.findFirst({
      where: { id: documentId, volunteerId: params.volunteerId },
      select: { id: true },
    });
    if (!doc) return fail(404, { message: "That document no longer exists." });

    try {
      await prisma.volunteerDocument.delete({ where: { id: doc.id } });
    } catch (err) {
      if ((err as { code?: string }).code !== "P2025") {
        console.error(err);
        return fail(500, {
          message: "Could not delete the document. Please try again.",
        });
      }
    }
    await audit({
      action: "volunteer.document-delete",
      summary: "Deleted a volunteer's document",
      entityType: "volunteer",
      entityId: params.volunteerId,
      entityLabel: await volunteerName(params.volunteerId),
      details: { documentId },
    });
    return { deleted: true };
  },

  // ---- Event assignments (called with fetch from Assignments.svelte) ----

  createAssignment: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    return createAssignment(
      params.volunteerId,
      locals.user?.id,
      await request.formData(),
    );
  },

  updateAssignment: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    return updateAssignment(params.volunteerId, await request.formData());
  },

  deleteAssignment: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    return deleteAssignment(params.volunteerId, await request.formData());
  },

  previewEmail: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    return previewAssignmentEmail(params.volunteerId, await request.formData());
  },

  sendEmail: async ({ request, params, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
    return sendAssignmentMessage(
      params.volunteerId,
      locals.user?.id,
      await request.formData(),
    );
  },
};
