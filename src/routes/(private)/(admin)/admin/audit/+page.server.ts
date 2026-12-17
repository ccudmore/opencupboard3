import type { PageServerLoad } from "./$types";
import { requirePermission } from "#lib/utils.ts";
import { searchAudit } from "#lib/server/auditSearch.ts";

// Read-only: nothing on this page can change or delete a record.
export const load: PageServerLoad = async ({ locals, url }) => {
  requirePermission(locals?.user?.permissions, url, ["view-audit"]);
  return searchAudit(url.searchParams);
};
