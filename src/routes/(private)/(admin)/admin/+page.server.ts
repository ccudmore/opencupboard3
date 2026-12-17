import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
  // someone who can only view the audit log starts there
  const canAdmin = locals.user?.permissions.includes("admin");
  throw redirect(303, canAdmin ? "/admin/users" : "/admin/audit");
};
