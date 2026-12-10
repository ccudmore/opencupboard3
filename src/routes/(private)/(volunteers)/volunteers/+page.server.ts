import type { PageServerLoad } from "./$types";
import { requirePermission } from "#lib/utils.ts";
import { pendingApplicationCount } from "#lib/server/dashboard.ts";
import {
  searchVolunteer,
  parseVolunteerSearchParams,
} from "#lib/server/queries/volunteer.ts";

export const load: PageServerLoad = async ({ locals, url }) => {
  requirePermission(locals?.user?.permissions, url, ["manage-volunteers"]);
  return {
    ...(await searchVolunteer(parseVolunteerSearchParams(url.searchParams))),
    pendingApplications: await pendingApplicationCount(),
  };
};
