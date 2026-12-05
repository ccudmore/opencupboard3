import type { PageServerLoad } from "./$types";
import { requirePermission } from "#lib/utils.ts";
import { requestsReport } from "#lib/server/requestsReport.ts";

export const load: PageServerLoad = async ({ locals, url }) => {
  requirePermission(locals?.user?.permissions, url, ["view-reports"]);
  return requestsReport(url.searchParams);
};
