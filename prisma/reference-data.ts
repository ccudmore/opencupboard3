import prisma from "./db.js";

// Reference data = the permissions and roles the application code depends on.
// It is safe to run on every deploy: everything is an upsert, so running it
// twice changes nothing.

export type PermissionSeed = { id: string; name: string; description: string };
export type RoleSeed = { name: string; permissionIds: string[] };

// Every id used in requirePermission(...) must be listed here.
export const permissions: PermissionSeed[] = [
  { id: "login", name: "Log in", description: "Log into the service" },
  {
    id: "manage-households",
    name: "Manage clients",
    description: "Manage households",
  },
  {
    id: "manage-appointments",
    name: "Manage appointments",
    description: "Manage appointments and bookings",
  },
  {
    id: "manage-configuration",
    name: "Manage system configuration",
    description: "Manage system configuration",
  },
  {
    id: "admin",
    name: "Administration",
    description: "Manage users, roles and their permissions",
  },
  {
    id: "manage-volunteers",
    name: "Manage volunteers",
    description: "Manage volunteers",
  },
  {
    id: "manage-inventory",
    name: "Manage inventory",
    description: "Manage inventory",
  },
  {
    id: "submit-expenses",
    name: "Submit expenses",
    description: "Submit expenses and see your own",
  },
  {
    id: "manage-expenses",
    name: "Manage expenses",
    description: "Review expenses: approve, reject and reimburse",
  },
  { id: "manage-donors", name: "Manage donors", description: "Manage donors" },
  {
    id: "view-dashboard",
    name: "View dashboard",
    description: "View dashboard",
  },
  {
    id: "view-reports",
    name: "View reports",
    description: "View reports, such as the household heat map",
  },
  {
    id: "manage-contacts",
    name: "Manage contacts",
    description: "Manage external contacts: suppliers, funders, partner agencies and so on",
  },
  { id: "access-volunteer", name: "Volunteer", description: "Volunteer" },
  {
    id: "view-audit",
    name: "View audit log",
    description: "Search and view the audit log of key and sensitive operations (Admin > Audit log)",
  },
];

const ADMINISTRATOR = "Administrator";

export const roles: RoleSeed[] = [
  // Administrators always get every permission, including ones added later.
  { name: ADMINISTRATOR, permissionIds: permissions.map((p) => p.id) },
  { name: "User", permissionIds: ["login"] },
  {
    name: "Client Manager",
    permissionIds: ["login", "manage-households", "manage-appointments"],
  },
  { name: "Volunteer Manager", permissionIds: ["login", "manage-volunteers"] },
  { name: "Volunteer", permissionIds: ["login", "access-volunteer"] },
  { name: "Donor Manager", permissionIds: ["login", "manage-donors"] },
  { name: "Contact Manager", permissionIds: ["login", "manage-contacts"] },
  { name: "Inventory Manager", permissionIds: ["login", "manage-inventory"] },
  { name: "Expense Submitter", permissionIds: ["login", "submit-expenses"] },
  {
    name: "Expense Manager",
    permissionIds: ["login", "submit-expenses", "manage-expenses"],
  },
];

// The calendar's event categories and the volunteer roles each one offers. These are only the
// starting point: they are loaded the first time (when there are no categories yet), and after that
// they are managed on the Admin > Event categories tab, so changes made there are never overwritten.
// Service Date and Appointment are always kept: the code depends on them.
export type EventCategorySeed = {
  name: string;
  color: string;
  builtIn?: boolean;
  roles: string[];
};

export const eventCategories: EventCategorySeed[] = [
  { name: "Service Date", color: "#2563eb", builtIn: true, roles: ["Supervisor", "Service Assistant"] },
  { name: "Meeting", color: "#7c3aed", roles: ["Chair", "Secretary", "Member", "Guest"] },
  { name: "Shopping", color: "#FFD580", roles: ["Shopper"] },
  { name: "Food Drives & Events", color: "#EDC8FF", roles: ["Supervisor", "Assistant", "Setup"] },
  { name: "Lion Hearts", color: "#90EE90", roles: ["Driver", "Sorter"] },
  { name: "Inventory", color: "#16a34a", roles: ["Supervisor", "Sorter"] },
  { name: "COBS Bread", color: "#ea580c", roles: ["Driver", "Sorter"] },
  // The individual appointment slots of service dates; shown on the calendar for reference only
  { name: "Appointment", color: "#0d9488", builtIn: true, roles: [] },
];

/** Makes the database match the lists above. The lists are the source of truth. */
export async function seedReferenceData() {
  await prisma.$transaction(async (tx) => {
    for (const p of permissions) {
      await tx.permission.upsert({
        where: { id: p.id },
        update: { name: p.name, description: p.description },
        create: p,
      });
    }

    for (const r of roles) {
      const existing = await tx.role.findUnique({ where: { name: r.name } });
      const role =
        existing ?? (await tx.role.create({ data: { name: r.name } }));

      // Roles are edited on the Admin > Roles tab, so a role that already exists keeps the
      // permissions it has. Only a new role gets the permissions listed above, and the
      // Administrator role also gets any permission added later.
      if (!existing || r.name === ADMINISTRATOR) {
        await tx.rolePermission.createMany({
          data: r.permissionIds.map((permissionId) => ({
            roleId: role.id,
            permissionId,
          })),
          skipDuplicates: true,
        });
      }
    }

    // Event categories and their roles: the first time only (see above), plus the built-in ones
    const firstTime = (await tx.eventCategory.count()) === 0;
    const roleIds = new Map<string, string>();
    const roleId = async (name: string) => {
      let id = roleIds.get(name);
      if (!id) {
        const role = await tx.eventRole.upsert({
          where: { name },
          update: {},
          create: { name },
        });
        id = role.id;
        roleIds.set(name, id);
      }
      return id;
    };
    for (const [index, c] of eventCategories.entries()) {
      if (!firstTime && !c.builtIn) continue;
      const existing = await tx.eventCategory.findUnique({
        where: { name: c.name },
      });
      if (existing) continue;
      const category = await tx.eventCategory.create({
        data: {
          name: c.name,
          color: c.color,
          builtIn: !!c.builtIn,
          sortOrder: index,
        },
      });
      for (const name of c.roles) {
        await tx.eventCategoryRole.create({
          data: { categoryId: category.id, roleId: await roleId(name) },
        });
      }
    }
  });
}
