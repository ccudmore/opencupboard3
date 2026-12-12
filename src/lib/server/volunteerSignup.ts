import { z } from "zod";
import prisma from "#lib/prisma.ts";
import { volunteerSchema } from "#lib/formschemas/volunteer.ts";
import { notifyPermission } from "#lib/server/notifications.ts";
import { CAPTCHA_MESSAGE, verifyHuman } from "#lib/server/captcha.ts";
import { tooMany } from "#lib/server/selfBooking.ts";
import { getSkillRoles } from "#lib/server/eventConfig.ts";
import { getSignupContent } from "#lib/server/signupContent.ts";
import { plainText, type QuestionKey } from "#lib/volunteerSignupContent.ts";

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
    about: z.string().trim().max(3000).default(""),
    languages: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    // the answer to each question that has one: a choice, or OTHER (with the text in `other`), or text
    answers: z.record(z.string(), z.string().trim().max(3000)).default({}),
    other: z.record(z.string(), z.string().trim().max(300)).default({}),
  });

/** What the page sends for "Other": the typed text is in `other`. */
export const OTHER = "__other__";

export async function signupOptions() {
  return { skillRoles: await getSkillRoles(), content: await getSignupContent() };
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

  // The questions as the administrator has set them up decide what is required and what the choices are
  const content = await getSignupContent();
  const ask = (key: QuestionKey) => content.questions[key];
  const name = (key: QuestionKey) => plainText(ask(key).label).slice(0, 80);
  const missing = (key: QuestionKey) => fail(400, `Please answer: ${name(key)}`);

  if (ask("phone").required && !d.phone1) return missing("phone");
  if (ask("about").required && !d.about) return missing("about");

  const answers: { key: string; label: string; answer: string }[] = [];
  const addAnswer = (key: QuestionKey, answer: string) =>
    answers.push({ key, label: plainText(ask(key).label).slice(0, 300), answer });

  for (const key of ["values", "mission", "foodHandling", "policeCheck"] as const) {
    const q = ask(key);
    let a = d.answers[key] ?? "";
    if (a === OTHER) {
      const typed = d.other[key] ?? "";
      if (!q.allowOther || !typed) return missing(key);
      a = `Other: ${typed}`;
    } else if (a && !q.choices.includes(a)) return missing(key);
    if (!a) {
      if (q.required) return missing(key);
      continue;
    }
    addAnswer(key, a);
  }

  // languages: choices, plus anything typed under "Other" (separated by commas)
  const languages = [...new Set(d.languages.filter((l) => l !== OTHER))];
  const typedLanguages = (d.languages.includes(OTHER) ? (d.other.languages ?? "") : "")
    .split(/[,;]/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (d.languages.includes(OTHER) && (!ask("languages").allowOther || !typedLanguages.length))
    return missing("languages");
  const allowedLanguages = new Set(ask("languages").choices);
  if (languages.some((l) => !allowedLanguages.has(l))) return missing("languages");
  languages.push(...typedLanguages.filter((l) => !languages.includes(l)));
  if (ask("languages").required && languages.length === 0) return missing("languages");

  if (d.other.shifts && ask("shifts").allowOther) addAnswer("shifts", `Other: ${d.other.shifts}`);
  for (const key of ["interview", "extra"] as const) {
    const a = d.answers[key] ?? "";
    if (!a) {
      if (ask(key).required) return missing(key);
      continue;
    }
    addAnswer(key, a);
  }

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
        applicationNote: d.about || null,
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

  await notifyPermission(MANAGERS, {
    subject: "New volunteer application",
    body: `${d.firstName} ${d.lastName} applied to volunteer on the sign-up page.`,
    link: "/volunteers/pending",
    createdBy: "public-signup",
  });
  return { ok: true as const };
}
