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
    const form = await event.request.formData();
    const data: Record<string, unknown> = Object.fromEntries(
      [...form.entries()].filter(([, v]) => typeof v === "string"),
    );
    const strings = (key: string) =>
      form.getAll(key).filter((v): v is string => typeof v === "string");
    data.skills = strings("skills");
    data.availability = {
      slots: strings("slots"),
      notes: String(form.get("availabilityNotes") ?? ""),
    };
    const r = await submitApplication(clientIp(event), data);
    return r.ok ? r : fail(r.status, { message: r.message });
  },
};
