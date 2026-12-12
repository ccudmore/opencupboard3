import type { Actions, PageServerLoad } from "./$types";
import { fail } from "@sveltejs/kit";
import { ORGANIZATION_NAME } from "$app/env/public";
import { signupOptions, submitApplication } from "#lib/server/volunteerSignup.ts";

// A public page: no sign-in. Everything a visitor can do is in $lib/server/volunteerSignup.ts.
export const load: PageServerLoad = async () => ({
  organization: ORGANIZATION_NAME,
  ...(await signupOptions()),
});

const clientIp = (e: { getClientAddress: () => string }) => {
  try {
    return e.getClientAddress();
  } catch {
    return "unknown";
  }
};

export const actions: Actions = {
  apply: async (event) => {
    // the page sends its answers as one JSON text, plus the hidden "website" trap and the captcha token
    const form = await event.request.formData();
    let data: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(String(form.get("payload") ?? "{}"));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) data = parsed;
    } catch {
      return fail(400, { message: "Something went wrong. Please try again." });
    }
    data.website = String(form.get("website") ?? "");
    data.captchaToken = String(form.get("captchaToken") ?? "");
    const r = await submitApplication(clientIp(event), data);
    return r.ok ? r : fail(r.status, { message: r.message });
  },
};
