import prisma from "#lib/prisma.ts";

// The kinds of calendar event and the volunteer roles each one offers. They are managed on the
// Admin > Event categories tab and read from the database whenever they are needed (the tables are
// tiny), so a change there applies straight away.

export const SERVICE_DATE_CATEGORY = "Service Date";
export const APPOINTMENT_CATEGORY = "Appointment";

/** The roles volunteers can be given on events of this type. Types that aren't listed have none. */
export async function rolesFor(eventType: string): Promise<string[]> {
  const category = await prisma.eventCategory.findUnique({
    where: { name: eventType },
    select: { roles: { select: { role: { select: { name: true } } } } },
  });
  return (category?.roles ?? []).map((r) => r.role.name).sort();
}

/** Event type -> its roles, for code that looks at many events at once. */
export async function getRoleMap(): Promise<Map<string, string[]>> {
  const categories = await prisma.eventCategory.findMany({
    select: {
      name: true,
      roles: { select: { role: { select: { name: true } } } },
    },
  });
  return new Map(
    categories.map((c) => [c.name, c.roles.map((r) => r.role.name).sort()]),
  );
}

/**
 * Every role that some kind of event offers, once each. A volunteer's skills are chosen from these.
 * `selfSelectableOnly` leaves out the internal roles, for what volunteers themselves can choose.
 */
export async function getSkillRoles(
  options: { selfSelectableOnly?: boolean } = {},
): Promise<string[]> {
  const roles = await prisma.eventRole.findMany({
    where: {
      categories: { some: { category: { active: true } } },
      ...(options.selfSelectableOnly ? { selfSelectable: true } : {}),
    },
    select: { name: true },
    orderBy: { name: "asc" },
  });
  return roles.map((r) => r.name);
}

/** All categories, in display order, with their roles. */
export function listCategories() {
  return prisma.eventCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { roles: { select: { role: { select: { name: true } } } } },
  });
}

/** The id of the category with this name (for the built-in ones, whose names can't change). */
export async function categoryIdByName(name: string): Promise<string> {
  const c = await prisma.eventCategory.findUnique({
    where: { name },
    select: { id: true },
  });
  if (!c) throw new Error(`The event category "${name}" does not exist. Run the reference-data seed.`);
  return c.id;
}

/** The id of the role with this name, or null for no role (""). Throws for a name that doesn't exist. */
export async function roleIdByName(name: string): Promise<string | null> {
  if (!name) return null;
  const r = await prisma.eventRole.findUnique({
    where: { name },
    select: { id: true },
  });
  if (!r) throw new Error(`Unknown role "${name}".`);
  return r.id;
}
