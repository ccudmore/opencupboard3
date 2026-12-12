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
  return { ok: true as const };
}

/** Goes back to the built-in wording. */
export async function resetSignupContent() {
  await prisma.signupContent.deleteMany({ where: { key: KEY } });
  return { ok: true as const, content: structuredClone(DEFAULT_CONTENT) };
}
