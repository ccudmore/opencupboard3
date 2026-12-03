import type { Actions, PageServerLoad } from "./$types";
import { requirePermission } from "#lib/utils.ts";
import { ADMIN_PERMISSION } from "#lib/server/adminActions.ts";
import {
  createCategory,
  deleteCategory,
  listEventConfig,
  moveCategory,
  updateCategory,
} from "#lib/server/eventCategories.ts";

export const load: PageServerLoad = async ({ locals, url }) => {
  requirePermission(locals?.user?.permissions, url, [ADMIN_PERMISSION]);
  return listEventConfig();
};

// Called with fetch from +page.svelte. Each one checks the permission itself.
const guarded =
  (run: (formData: FormData) => unknown): import("./$types").Action =>
  async ({ request, locals, url }) => {
    requirePermission(locals?.user?.permissions, url, [ADMIN_PERMISSION]);
    return run(await request.formData()) as never;
  };

export const actions: Actions = {
  createCategory: guarded(createCategory),
  updateCategory: guarded(updateCategory),
  moveCategory: guarded(moveCategory),
  deleteCategory: guarded(deleteCategory),
};
