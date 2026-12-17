import { audit } from "#lib/server/audit.ts";
import prisma from "#lib/prisma.ts";
import {
  DEFAULT_CONTENT,
  cleanContent,
  contentDiff,
  contentSchema,
  mergeContent,
  type SignupContent,
} from "#lib/volunteerSignupContent.ts";

const KEY = "volunteer-signup";

/** The wording of the volunteer sign-up page: the built-in text with the administrator's changes on top. */
export async function getSignupContent(): Promise<SignupContent> {
  const row = await prisma.signupContent.findUnique({ where: { key: KEY } });
  return mergeContent(row?.content);
}

export async function saveSignupContent(input: unknown, userId?: string | null) {
  const parsed = contentSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, status: 400, message: "Some of the text is too long or missing." };
  const content = cleanContent(parsed.data as SignupContent);
  const diff = contentDiff(content);
  if (diff === null) await prisma.signupContent.deleteMany({ where: { key: KEY } });
  else
    await prisma.signupContent.upsert({
      where: { key: KEY },
      create: { key: KEY, content: diff as never, updatedBy: userId ?? null },
      update: { content: diff as never, updatedBy: userId ?? null },
    });
  await audit({
    action: "config.signup-content",
    summary: diff === null ? "Saved the volunteer sign-up page with the built-in wording" : "Changed the wording or questions of the volunteer sign-up page",
    entityType: "signup-page",
    entityLabel: "Volunteer sign-up",
    details: { questions: content.questions.length },
  });
  return { ok: true as const };
}

/** Goes back to the built-in wording. */
export async function resetSignupContent() {
  await prisma.signupContent.deleteMany({ where: { key: KEY } });
  await audit({
    action: "config.signup-content",
    summary: "Restored the built-in wording of the volunteer sign-up page",
    entityType: "signup-page",
    entityLabel: "Volunteer sign-up",
  });
  return { ok: true as const, content: structuredClone(DEFAULT_CONTENT) };
}
