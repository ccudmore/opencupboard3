import { audit } from "#lib/server/audit.ts";
import { z } from "zod";
import prisma from "#lib/prisma.ts";
import { volunteerSchema } from "#lib/formschemas/volunteer.ts";
import { notifyPermission } from "#lib/server/notifications.ts";
import { CAPTCHA_MESSAGE, verifyHuman } from "#lib/server/captcha.ts";
import { tooMany } from "#lib/server/selfBooking.ts";
import { getSkillRoles } from "#lib/server/eventConfig.ts";
import { getSignupContent } from "#lib/server/signupContent.ts";
import { plainText } from "#lib/volunteerSignupContent.ts";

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
    // choices from the languages list, and OTHER with the typed languages in `languagesOther`
    languages: z.array(z.string().trim().min(1).max(60)).max(60).default([]),
    languagesOther: z.string().trim().max(300).default(""),
    // the questionnaire: by question id, a text or a list of choices (OTHER, with its text in `other`)
    answers: z
      .record(z.string(), z.union([z.string().max(3000), z.array(z.string().max(300)).max(60)]))
      .default({}),
    other: z.record(z.string(), z.string().trim().max(300)).default({}),
  });

/** What the page sends for "Other": the typed text is in `other` (or `languagesOther`). */
export const OTHER = "__other__";

export async function signupOptions() {
  return { skillRoles: await getSkillRoles({ selfSelectableOnly: true }), content: await getSignupContent() };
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

  // The wording and questionnaire as the administrator has set them up decide what is required and what the choices are
  const content = await getSignupContent();
  const bad = (what: string) => fail(400, `Please answer: ${plainText(what).slice(0, 80)}`);

  if (content.phoneRequired && !d.phone1) return bad("Phone number");

  const languages = [...new Set(d.languages.filter((l) => l !== OTHER))];
  const allowed = new Set(content.languageChoices);
  if (languages.some((l) => !allowed.has(l))) return bad(content.languagesLabel);
  if (d.languages.includes(OTHER)) {
    const typed = d.languagesOther
      .split(/[,;]/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!typed.length) return bad(content.languagesLabel);
    languages.push(...typed.filter((l) => !languages.includes(l)));
  }
  if (content.languagesRequired && languages.length === 0) return bad(content.languagesLabel);

  const answers: { key: string; label: string; answer: string }[] = [];
  for (const q of content.questions) {
    if (q.type === "statement") continue;
    const raw = d.answers[q.id];
    const typedOther = d.other[q.id] ?? "";
    let answer = "";
    if (q.type === "short" || q.type === "long") {
      answer = typeof raw === "string" ? raw.trim() : "";
    } else {
      const picked = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(
        (x, i, all) => all.indexOf(x) === i,
      );
      if (q.type === "single" && picked.length > 1) return bad(q.label);
      const parts: string[] = [];
      for (const c of picked) {
        if (c === OTHER) {
          if (!q.allowOther || !typedOther) return bad(q.label);
          parts.push(`Other: ${typedOther}`);
        } else if (q.choices.includes(c)) parts.push(c);
        else return bad(q.label);
      }
      answer = parts.join("; ");
    }
    if (!answer) {
      if (q.required) return bad(q.label);
      continue;
    }
    answers.push({ key: q.id, label: plainText(q.label).slice(0, 300), answer });
  }

  // Only roles that exist and that volunteers may choose themselves are kept (internal roles are ignored)
  const roles = await prisma.eventRole.findMany({
    where: { name: { in: d.skills }, selfSelectable: true },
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
        applicationAnswers: answers,
        languages: languages.slice(0, 30),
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

  await audit({
    action: "volunteer.apply",
    summary: `${d.firstName} ${d.lastName} applied to volunteer on the public sign-up page`,
    entityType: "volunteer",
    entityLabel: `${d.firstName} ${d.lastName}`,
    actor: { name: "Public sign-up" },
    ip,
  });
  await notifyPermission(MANAGERS, {
    subject: "New volunteer application",
    body: `${d.firstName} ${d.lastName} applied to volunteer on the sign-up page.`,
    link: "/volunteers/pending",
    createdBy: "public-signup",
  });
  return { ok: true as const };
}
