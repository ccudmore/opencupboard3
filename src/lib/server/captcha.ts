import {
  TURNSTILE_SECRET_KEY,
  TURNSTILE_SITE_KEY,
} from "$app/env/private";

// The "I am not a robot" check on the public sign-up pages is Cloudflare Turnstile. It is only used
// when both TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are set. Without them there is no check at
// all: nothing is shown and sign-ups go straight through (the pages still have a hidden trap field
// and per-address limits).

export const CAPTCHA_MESSAGE = "The check was not completed. Please try again.";

/** The Turnstile site key, or "" when the check is switched off. */
export const turnstileSiteKey = () =>
  TURNSTILE_SITE_KEY && TURNSTILE_SECRET_KEY ? TURNSTILE_SITE_KEY : "";

/** Did this visitor pass the check? Always true when it is switched off. `token` is what the form sent. */
export async function verifyHuman(token: unknown, ip: string): Promise<boolean> {
  if (!turnstileSiteKey()) return true;
  if (typeof token !== "string" || token === "" || token.length > 4096) return false;
  try {
    const body = new URLSearchParams({ secret: TURNSTILE_SECRET_KEY, response: token });
    if (ip && ip !== "unknown") body.set("remoteip", ip);
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    const result = (await r.json()) as { success?: boolean };
    return result.success === true;
  } catch (err) {
    console.error("Turnstile check failed:", err); // can't reach Cloudflare: the visitor can try again
    return false;
  }
}
