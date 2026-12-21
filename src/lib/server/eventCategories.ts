import { fail } from "@sveltejs/kit";
import { audit } from "#lib/server/audit.ts";
import prisma from "#lib/prisma.ts";

// Admin > Event categories: add, change, reorder and retire the kinds of calendar event, manage the
// volunteer roles, and choose which roles each kind of event offers. The caller has already checked
// the `admin` permission.
//
// Events, assignments, volunteer needs and volunteer skills point at categories and roles by id, so
// renaming one never touches them. Service Date and Appointment are built in (the code depends on
// them): their volunteer roles can be changed here, but they can't be renamed, recoloured, made
// inactive, moved or deleted.

const MAX_NAME = 60;
const COLOR = /^#[0-9a-fA-F]{6}$/;

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

function handleError(err: unknown) {
  console.error(err);
  return fail(500, { message: "Something went wrong. Please try again." });
}

const notFound = (what: string) =>
  fail(404, { message: `That ${what} no longer exists.` });

const LOCKED = "Service Date and Appointment are built in, so only their volunteer roles can be changed.";

/** A name that is 1 to 60 characters and isn't used (ignoring capitals) by another of the same kind. */
async function checkName(
  kind: "category" | "role",
  name: string,
  exceptId?: string,
): Promise<string | null> {
  if (!name) return "Enter a name.";
  if (name.length > MAX_NAME) return `Use ${MAX_NAME} characters or fewer.`;
  const taken =
    kind === "category"
      ? await prisma.eventCategory.findFirst({
          where: { name: { equals: name, mode: "insensitive" }, id: { not: exceptId } },
          select: { id: true },
        })
      : await prisma.eventRole.findFirst({
          where: { name: { equals: name, mode: "insensitive" }, id: { not: exceptId } },
          select: { id: true },
        });
  return taken ? `There is already a ${kind} called "${name}".` : null;
}

/** Everything the admin page shows. */
export async function listEventConfig() {
  const [categories, roles] = await Promise.all([
    prisma.eventCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        roles: { select: { roleId: true } },
        _count: { select: { events: true } },
      },
    }),
    prisma.eventRole.findMany({
      orderBy: { name: "asc" },
      include: {
        categories: { select: { categoryId: true } },
        _count: { select: { assignments: true, needs: true, volunteers: true } },
      },
    }),
  ]);
  return {
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      color: c.color,
      active: c.active,
      builtIn: c.builtIn,
      roleIds: c.roles.map((r) => r.roleId),
      events: c._count.events,
    })),
    roles: roles.map((r) => ({
      id: r.id,
      name: r.name,
      selfSelectable: r.selfSelectable,
      categories: r.categories.length,
      assignments: r._count.assignments,
      needs: r._count.needs,
      skills: r._count.volunteers,
    })),
  };
}

// ---------------------------------------------------------------- categories

export async function createCategory(formData: FormData) {
  const name = text(formData, "name");
  const color = text(formData, "color");
  const problem = await checkName("category", name);
  if (problem) return fail(400, { message: problem });
  if (!COLOR.test(color)) return fail(400, { message: "Choose a colour." });
  try {
    const last = await prisma.eventCategory.aggregate({ _max: { sortOrder: true } });
    const roleIds = parseIds(formData.get("roleIds"));
    const category = await prisma.eventCategory.create({
      data: {
        name,
        color,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
        roles: { create: roleIds.map((roleId) => ({ roleId })) },
      },
    });
    return { categoryId: category.id };
  } catch (err) {
    return handleError(err);
  }
}

function parseIds(raw: FormDataEntryValue | null): string[] {
  try {
    const list = JSON.parse(String(raw ?? "[]"));
    return Array.isArray(list)
      ? [...new Set(list.filter((x): x is string => typeof x === "string"))]
      : [];
  } catch {
    return [];
  }
}

export async function updateCategory(formData: FormData) {
  const categoryId = text(formData, "categoryId");
  let name = text(formData, "name");
  let color = text(formData, "color");
  let active = text(formData, "active") === "true";
  const roleIds = parseIds(formData.get("roleIds"));

  const existing = await prisma.eventCategory.findUnique({
    where: { id: categoryId },
    include: { roles: { select: { roleId: true } } },
  });
  if (!existing) return notFound("category");
  if (existing.builtIn) {
    // built in: only the roles change
    name = existing.name;
    color = existing.color;
    active = existing.active;
  } else {
    const problem = await checkName("category", name, categoryId);
    if (problem) return fail(400, { message: problem });
    if (!COLOR.test(color)) return fail(400, { message: "Choose a colour." });
  }

  const known = await prisma.eventRole.findMany({
    where: { id: { in: roleIds } },
    select: { id: true },
  });
  if (known.length !== roleIds.length)
    return fail(400, { message: "One of the roles no longer exists." });

  const removed = existing.roles
    .map((r) => r.roleId)
    .filter((id) => !roleIds.includes(id));
  const added = roleIds.filter((id) => !existing.roles.some((r) => r.roleId === id));

  try {
    // Roles taken off a category that people already hold on its events keep working on those events;
    // this counts them so the screen can say so.
    const stillUsed = removed.length
      ? (await prisma.volunteerAssignments.count({
          where: { roleId: { in: removed }, event: { categoryId } },
        })) +
        (await prisma.eventVolunteerNeed.count({
          where: { roleId: { in: removed }, event: { categoryId } },
        }))
      : 0;

    await prisma.$transaction([
      prisma.eventCategory.update({
        where: { id: categoryId },
        data: { name, color, active },
      }),
      prisma.eventCategoryRole.deleteMany({
        where: { categoryId, roleId: { in: removed } },
      }),
      prisma.eventCategoryRole.createMany({
        data: added.map((roleId) => ({ categoryId, roleId })),
      }),
    ]);
    return { categoryId, stillUsed };
  } catch (err) {
    return handleError(err);
  }
}

export async function moveCategory(formData: FormData) {
  const categoryId = text(formData, "categoryId");
  const direction = text(formData, "direction");
  if (direction !== "up" && direction !== "down")
    return fail(400, { message: "Invalid request." });
  try {
    const list = await prisma.eventCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, builtIn: true },
    });
    const i = list.findIndex((c) => c.id === categoryId);
    if (i < 0) return notFound("category");
    if (list[i].builtIn) return fail(403, { message: LOCKED });
    const j = direction === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= list.length) return { moved: false };
    [list[i], list[j]] = [list[j], list[i]];
    await prisma.$transaction(
      list.map((c, index) =>
        prisma.eventCategory.update({
          where: { id: c.id },
          data: { sortOrder: index },
        }),
      ),
    );
    return { moved: true };
  } catch (err) {
    return handleError(err);
  }
}

export async function deleteCategory(formData: FormData) {
  const categoryId = text(formData, "categoryId");
  const category = await prisma.eventCategory.findUnique({
    where: { id: categoryId },
    include: { _count: { select: { events: true } } },
  });
  if (!category) return notFound("category");
  if (category.builtIn) return fail(403, { message: LOCKED });
  if (category._count.events > 0)
    return fail(409, {
      message: `${category._count.events} event(s) use this category, so it can't be deleted. Make it inactive instead: it stops being offered for new events and its existing events keep showing.`,
    });
  try {
    await prisma.eventCategory.delete({ where: { id: categoryId } });
    await audit({ action: "config.category-delete", summary: `Deleted the event category ${category.name}`, entityType: "event-category", entityId: categoryId, entityLabel: category.name });
    return { deleted: true };
  } catch (err) {
    return handleError(err);
  }
}

// ---------------------------------------------------------------- roles

export async function createRole(formData: FormData) {
  const name = text(formData, "name");
  const problem = await checkName("role", name);
  if (problem) return fail(400, { message: problem });
  try {
    const role = await prisma.eventRole.create({ data: { name } });
    return { roleId: role.id };
  } catch (err) {
    return handleError(err);
  }
}

/** Renaming only changes the name everywhere it is shown: assignments, needs and skills follow by id. */
export async function renameRole(formData: FormData) {
  const roleId = text(formData, "roleId");
  const name = text(formData, "name");
  const problem = await checkName("role", name, roleId);
  if (problem) return fail(400, { message: problem });
  try {
    await prisma.eventRole.update({ where: { id: roleId }, data: { name } });
    return { roleId };
  } catch (err) {
    if ((err as { code?: string })?.code === "P2025") return notFound("role");
    return handleError(err);
  }
}

/** Whether volunteers can choose this role themselves when they sign up (false: internal only). */
export async function setRoleSelfSelectable(formData: FormData) {
  const roleId = text(formData, "roleId");
  const selfSelectable = text(formData, "selfSelectable") === "true";
  try {
    const role = await prisma.eventRole.update({
      where: { id: roleId },
      data: { selfSelectable },
      select: { name: true },
    });
    await audit({
      action: "config.volunteer-role-visibility",
      summary: selfSelectable
        ? `Volunteers can now choose the role ${role.name} when they sign up`
        : `Made the volunteer role ${role.name} internal only`,
      entityType: "volunteer-role",
      entityId: roleId,
      entityLabel: role.name,
      details: { selfSelectable },
    });
    return { roleId, selfSelectable };
  } catch (err) {
    if ((err as { code?: string })?.code === "P2025") return notFound("role");
    return handleError(err);
  }
}

export async function deleteRole(formData: FormData) {
  const roleId = text(formData, "roleId");
  const role = await prisma.eventRole.findUnique({
    where: { id: roleId },
    include: {
      _count: { select: { assignments: true, needs: true, volunteers: true } },
    },
  });
  if (!role) return notFound("role");
  const { assignments, needs, volunteers } = role._count;
  if (assignments + needs + volunteers > 0)
    return fail(409, {
      message: `This role is in use (${assignments} assignment(s), ${needs} staffing need(s), ${volunteers} volunteer skill(s)), so it can't be deleted. Take it off the categories that offer it instead.`,
    });
  try {
    await prisma.eventRole.delete({ where: { id: roleId } });
    await audit({ action: "config.volunteer-role-delete", summary: `Deleted the volunteer role ${role.name}`, entityType: "volunteer-role", entityId: roleId, entityLabel: role.name });
    return { deleted: true };
  } catch (err) {
    return handleError(err);
  }
}
