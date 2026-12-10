import { z } from "zod";
import prisma from "#lib/prisma.ts";
import { volunteerSchema } from "#lib/formschemas/volunteer.ts";
import { notifyPermission } from "#lib/server/notifications.ts";
import { CAPTCHA_MESSAGE, verifyHuman } from "#lib/server/captcha.ts";
import { tooMany } from "#lib/server/selfBooking.ts";
import { getSkillRoles } from "#lib/server/eventConfig.ts";

// The public volunteer sign-up page. Nobody signs in: the application is saved as a volunteer with
// status PENDING and no login. A volunteer manager reviews it (Volunteers > Pending applications);
// approving it creates the login.

const MANAGERS = ["manage-volunteers"];

const fail = (status: number, message: string) => ({
  ok: false as const,
  status,
  message,
});

const applicationSchema = volunteerSchema
  .pick({
    firstName: true,
    lastName: true,
    street: true,
    city: true,
    postalCode: true,
    phone1: true,
    availability: true,
    skills: true,
  })
  .extend({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, "Enter your email address")
      .max(254)
      .pipe(z.email("Enter a valid email address")),
    note: z.string().trim().max(1000).default(""),
  });

export async function signupOptions() {
  return { skillRoles: await getSkillRoles() };
}

/** Saves an application. A repeat from someone already volunteering or already waiting is quietly accepted without making a second one. */
export async function submitApplication(
  ip: string,
  data: Record<string, unknown>,
) {
  // A hidden field that only a bot fills in: act as if it worked
  if (typeof data.website === "string" && data.website.trim() !== "")
    return { ok: true as const };
  if (tooMany(`volunteer-signup:${ip}`, 5, 60 * 60_000))
    return fail(
      429,
      "Too many tries. Please wait a few minutes and try again, or contact us.",
    );
  if (!(await verifyHuman(data.captchaToken, ip)))
    return fail(400, CAPTCHA_MESSAGE);

  const parsed = applicationSchema.safeParse(data);
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  const d = parsed.data;

  // Only roles that exist are kept
  const roles = await prisma.eventRole.findMany({
    where: { name: { in: d.skills } },
    select: { id: true },
  });

  // Don't reveal whether an email is known, and don't pile up repeats
  const already =
    (await prisma.volunteer.findFirst({
      where: {
        status: { in: ["PENDING", "ACTIVE"] },
        OR: [
          { applicantEmail: { equals: d.email, mode: "insensitive" } },
          { user: { email: { equals: d.email, mode: "insensitive" } } },
        ],
      },
      select: { id: true },
    })) !== null;
  if (already) return { ok: true as const };

  try {
    await prisma.volunteer.create({
      data: {
        status: "PENDING",
        firstName: d.firstName,
        lastName: d.lastName,
        applicantEmail: d.email,
        applicationNote: d.note || null,
        phone1: d.phone1 || null,
        street: d.street,
        city: d.city,
        postalCode: d.postalCode,
        availability: d.availability,
        createdBy: "public-signup",
        skills: { create: roles.map((r) => ({ roleId: r.id })) },
        statusHistory: {
          create: { status: "PENDING", changedBy: "public-signup" },
        },
      },
    });
  } catch (err) {
    console.error(err);
    return fail(500, "Something went wrong. Please try again, or contact us.");
  }

  await notifyPermission(MANAGERS, {
    subject: "New volunteer application",
    body: `${d.firstName} ${d.lastName} applied to volunteer on the sign-up page.`,
    link: "/volunteers/pending",
    createdBy: "public-signup",
  });
  return { ok: true as const };
}
