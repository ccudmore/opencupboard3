import type { Actions, PageServerLoad } from "./$types";
import { fail } from "@sveltejs/kit";
import { requirePermission } from "#lib/utils.ts";
import { ADMIN_PERMISSION } from "#lib/server/adminActions.ts";
import {
  getSignupContent,
  resetSignupContent,
  saveSignupContent,
} from "#lib/server/signupContent.ts";

export const load: PageServerLoad = async ({ locals, url }) => {
  requirePermission(locals?.user?.permissions, url, [ADMIN_PERMISSION]);
  return { content: await getSignupContent() };
};

export const actions: Actions = {
  /** Saves the wording. The page sends it as one JSON text. */
  save: async ({ request, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, [ADMIN_PERMISSION]);
    let input: unknown;
    try {
      input = JSON.parse(String((await request.formData()).get("content") ?? ""));
    } catch {
      return fail(400, { message: "Could not read the changes. Please try again." });
    }
    const r = await saveSignupContent(input, locals.user?.id);
    return r.ok ? { success: true } : fail(r.status, { message: r.message });
  },

  /** Goes back to the built-in wording. */
  reset: async ({ locals, url }) => {
    requirePermission(locals?.user?.permissions, url, [ADMIN_PERMISSION]);
    const r = await resetSignupContent();
    return { success: true, content: r.content };
  },
};
