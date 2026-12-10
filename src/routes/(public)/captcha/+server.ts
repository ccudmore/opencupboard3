import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { turnstileSiteKey } from "#lib/server/captcha.ts";

// Does a public sign-up form need an "I am not a robot" check, and which site key does it use?
export const GET: RequestHandler = () => {
  const siteKey = turnstileSiteKey();
  return json(siteKey ? { mode: "turnstile", siteKey } : { mode: "none" }, {
    headers: { "Cache-Control": "no-store" },
  });
};
