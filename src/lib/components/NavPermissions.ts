import {
  CogOutline,
  ChartPieOutline,
  CalendarEditOutline,
  ProfileCardOutline,
  AwardOutline,
  AddressBookOutline,
  CartOutline,
  ChartOutline,
  SchoolOutline,
  UsersOutline,
  DollarOutline,
  ChartMixedDollarOutline,
} from "flowbite-svelte-icons";
import { hasPermission } from "#lib/utils.ts";

const availableApps = {
  households: {
    name: "Houesholds",
    label: "Households",
    href: "/households",
    icon: ProfileCardOutline,
    subContent: "",
  },
  servicedates: {
    name: "Service Dates",
    label: "Service Dates",
    href: "/servicedates",
    icon: CartOutline,
    subContent: "",
  },
  calendar: {
    name: "Calendar",
    label: "Calendar",
    href: "/calendar",
    icon: CalendarEditOutline,
    subContent: "",
  },
  volunteers: {
    name: "Volunteers",
    label: "Volunteers",
    href: "/volunteers",
    icon: UsersOutline,
    subContent: "",
  },
  reports: {
    name: "Reports",
    label: "Reports",
    href: "/reports",
    icon: ChartOutline,
    subContent: "",
  },
  contacts: {
    name: "Contacts",
    label: "Contacts",
    href: "/contacts",
    icon: AddressBookOutline,
    subContent: "",
  },
  admin: {
    name: "Admin",
    label: "Admin",
    href: "/admin",
    icon: CogOutline,
    subContent: "",
    submenus: [
      {
        name: "Users",
        label: "Users",
        href: "/admin/users",
        icon: CogOutline,
        subContent: "",
      },
      {
        name: "Roles",
        label: "Roles",
        href: "/admin/roles",
        icon: CogOutline,
        subContent: "",
      },
      {
        name: "Sites",
        label: "Sites",
        href: "/admin/sites",
        icon: CogOutline,
        subContent: "",
      },
    ],
  },
  expenses: {
    name: "Expenses",
    label: "Expenses",
    href: "/expenses",
    icon: ChartMixedDollarOutline,
    subContent: "",
  },
  inventory: {
    name: "Inventory",
    label: "Inventory",
    href: "/inventory",
    icon: SchoolOutline,
    subContent: "",
  },
  volunteer: {
    name: "Volunteer",
    label: "My Volunteering",
    href: "/volunteer",
    icon: AwardOutline,
    subContent: "",
  },
};

export function getPermittedApps(permissions: string[] | null | undefined) {
  const apps = Array();
  if (hasPermission(permissions, ["manage-households"])) {
    apps.push(availableApps.households);
  }
  if (hasPermission(permissions, ["manage-appointments"])) {
    apps.push(availableApps.servicedates);
  }
  if (
    hasPermission(permissions, ["manage-appointments", "manage-volunteers"])
  ) {
    apps.push(availableApps.calendar);
  }
  if (hasPermission(permissions, ["view-reports"])) {
    apps.push(availableApps.reports);
  }
  if (hasPermission(permissions, ["manage-contacts"])) {
    apps.push(availableApps.contacts);
  }
  if (hasPermission(permissions, ["manage-configuration", "view-audit"])) {
    apps.push(availableApps.admin);
  }
  if (hasPermission(permissions, ["manage-volunteers"])) {
    apps.push(availableApps.volunteers);
  }
  if (hasPermission(permissions, ["manage-inventory"])) {
    apps.push(availableApps.inventory);
  }
  if (hasPermission(permissions, ["submit-expenses", "manage-expenses"])) {
    apps.push(availableApps.expenses);
  }
  if (hasPermission(permissions, ["access-volunteer"])) {
    apps.push(availableApps.volunteer);
  }
  return apps;
}
