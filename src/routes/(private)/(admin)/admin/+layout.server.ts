import type { LayoutServerLoad } from "./$types";
import { requirePermission } from "#lib/utils.ts";

// The Admin pages need the `admin` permission, except the audit log, which needs `view-audit`.
// So this lets in anyone with either, and every page and action checks for the one it needs
// (this runs only when a page is loaded).
export const load: LayoutServerLoad = async ({ locals, url }) => {
  requirePermission(locals?.user?.permissions, url, ["admin", "view-audit"]);
  return { permissions: locals.user?.permissions ?? [] };
};
