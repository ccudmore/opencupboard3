import { HouseholdStatus, type Prisma } from "./src/generated/prisma/client.js";
import prisma from "./db.js";
import { seedReferenceData } from "./reference-data.js";
import { createUserWithPassword } from "./users.js";
import { communityTableSignupContent } from "./sample-signup-content.ts";
import { addressQuery, lookupAddress } from "../src/lib/geocodeLookup.ts";
import {
  EventStatus,
  ClientIdentificationType,
  ClientRelationship,
  AppointmentBookingStatus,
  DatedRequestStatus,
  ServiceTime,
  DeliveryType,
} from "./src/generated/prisma/client.js";

// SAMPLE DATA for development and demos only. Never run this against real data.
// Production gets reference data (seed-reference.ts) and the bootstrap admin.
if (
  process.env.NODE_ENV === "production" &&
  process.env.ALLOW_SAMPLE_DATA !== "true"
) {
  console.error(
    "Refusing to load sample data in production (set ALLOW_SAMPLE_DATA=true to override).",
  );
  process.exit(1);
}

const SAMPLE_PASSWORD =
  process.env.SAMPLE_USER_PASSWORD ?? "sample-password-123";
const HOUSEHOLD_ID = "sample-household-1";

const sampleUsers = [
  {
    email: "craig@cudmore.ca",
    name: "Craig Cudmore",
    roleNames: ["Administrator"],
  },
  {
    email: "admin@example.com",
    name: "Sample Admin",
    roleNames: ["Administrator"],
  },
  {
    email: "clients@example.com",
    name: "Sample Client Manager",
    roleNames: ["Client Manager"],
  },
  {
    email: "volunteers@example.com",
    name: "Sample Volunteer Manager",
    roleNames: ["Volunteer Manager"],
  },
  { email: "viewer@example.com", name: "Sample User", roleNames: ["User"] },
];

/** A date `days` from today at the given time, so sample events are never in the past. */
function at(days: number, hour: number, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

const sites = [
  { name: "Sample Hall A", street: "1 Example Road", city: "Gloucester" },
  { name: "Sample Hall B", street: "2 Example Road", city: "Gloucester" },
];

const services = [
  {
    id: "sample-service-1",
    title: "Day 1 morning",
    start: at(7, 10),
    end: at(7, 12),
  },
  {
    id: "sample-service-2",
    title: "Day 1 afternoon",
    start: at(7, 16),
    end: at(7, 20),
  },
  {
    id: "sample-service-3",
    title: "Day 2 morning",
    start: at(8, 10),
    end: at(8, 12),
  },
  {
    id: "sample-service-4",
    title: "Day 2 afternoon",
    start: at(8, 16),
    end: at(8, 20),
  },
];

const household: Prisma.HouseholdCreateInput = {
  id: HOUSEHOLD_ID,
  uniqueId: "DEMO",
  status: HouseholdStatus.ACTIVE,
  dietaryRestrictions: ["Halal", "Lactose Free"],
  pets: "a dog",
  notes: "Sample household",
  preferredServiceTypes: [DeliveryType.PICKUP, DeliveryType.DELIVERY],
  preferredTimeOfDay: [
    ServiceTime.WEDNESDAY_MORNING,
    ServiceTime.FRIDAY_EVENING,
  ],
  howHeard: "Website",
  street: "123 Example Street",
  street2: "",
  city: "Ottawa",
  postalCode: "K2P 1A1",
  state: "Ontario",
  country: "Canada",
  createdBy: "Seed",
  datedRequests: {
    createMany: {
      data: [
        {
          status: DatedRequestStatus.ACTIVE,
          requestText: "Sample request",
          type: "Prayer",
          createdBy: "Seed",
        },
        {
          status: DatedRequestStatus.CLOSED,
          requestText: "Older sample request",
          type: "Prayer",
          createdBy: "Seed",
        },
      ],
    },
  },
  members: {
    createMany: {
      data: Array.from({ length: 12 }, (_, i) => ({
        firstName: `Sample${i + 1}`,
        lastName: "Person",
        idChecked: ClientIdentificationType.DRIVERS_LICENSE,
        birthYear: 1980 + i,
        email: `sample${i + 1}@example.com`,
        phone: "613-555-0100",
        isPrimary: i < 2,
        relationship: i < 2 ? undefined : ClientRelationship.OTHER,
        createdBy: "Seed",
      })),
    },
  },
};

async function main() {
  // Roles and permissions must exist before users can be created.
  await seedReferenceData();

  for (const u of sampleUsers) {
    if (await prisma.user.findUnique({ where: { email: u.email } })) continue;
    await createUserWithPassword({ ...u, password: SAMPLE_PASSWORD });
    console.log(`Created user ${u.email} (${u.roleNames.join(", ")})`);
  }

  // Before the "already loaded" check so that re-running the seed fills it in on an existing sample database
  await seedSignupContent();

  if (await prisma.household.findUnique({ where: { id: HOUSEHOLD_ID } })) {
    console.log(
      "Sample data already loaded; to reload it, reset the development database.",
    );
    return;
  }

  for (const s of sites) {
    await prisma.site.upsert({
      where: { name: s.name },
      update: {},
      create: s,
    });
  }

  // Look up the sample address for the heat map. If there is no internet, the household is
  // still created, and the report page can look it up later.
  const query = addressQuery({
    street: household.street ?? null,
    city: household.city ?? null,
    state: household.state,
    postalCode: household.postalCode ?? null,
    country: household.country,
  });
  if (query) {
    try {
      const found = await lookupAddress(query);
      household.latitude = found?.lat ?? null;
      household.longitude = found?.lng ?? null;
      household.geocodedQuery = query;
    } catch (err) {
      console.warn("Could not look up the sample address:", err);
      household.latitude = 45.2759065;
      household.longitude = -75.925804;
    }
  }
  await prisma.household.create({
    data: {
      ...household,
      statusHistory: { create: { status: household.status ?? HouseholdStatus.ACTIVE, changedBy: "Seed" } },
    },
  });
  console.log(`Created household ${HOUSEHOLD_ID}`);

  // Test notifications for the bell in the header (all unread)
  const craig = await prisma.user.findUnique({
    where: { email: "craig@cudmore.ca" },
  });
  if (craig) {
    const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);
    await prisma.notification.createMany({
      data: [
        {
          subject: "New volunteer sign-up",
          body: "Sample Volunteer One signed up for the Wednesday sorting shift and is waiting for approval.",
          link: "/volunteers",
          createdAt: minutesAgo(5),
        },
        {
          subject: "New household registered",
          body: "A household registered online and needs review.",
          link: "/households/pending",
          createdAt: minutesAgo(30),
        },
        {
          subject: "Appointment booked",
          body: "Sample household booked an appointment for the next service date.",
          link: "/households",
          createdAt: minutesAgo(90),
        },
        {
          subject: "Service date coming up",
          body: "The next service date is this week. Check that volunteers are lined up.",
          link: "/servicedates",
          createdAt: minutesAgo(60 * 5),
        },
        {
          subject: "Welcome to Open Cupboard",
          body: "This is a sample notification created with the test data.",
          createdAt: minutesAgo(60 * 26),
        },
      ].map((n) => ({ ...n, userId: craig.id, createdBy: "Seed" })),
    });
    console.log("Created 5 sample notifications for craig@cudmore.ca");
  }

  // Every volunteer is a user: a login with the Volunteer role, plus a volunteer profile
  for (const [n, lastName] of [
    ["one", "Volunteer One"],
    ["two", "Volunteer Two"],
  ]) {
    const user = await createUserWithPassword({
      email: `volunteer-${n}@example.com`,
      name: `Sample ${lastName}`,
      password: SAMPLE_PASSWORD,
      roleNames: ["Volunteer"],
    });
    await prisma.volunteer.create({
      data: {
        userId: user.id,
        firstName: "Sample",
        lastName,
        statusHistory: { create: { status: "ACTIVE", changedBy: "Seed" } },
      },
    });
  }

  const location = { connect: { name: sites[0].name } };
  const extraEvents = [
    {
      id: "sample-sorting-1",
      type: "Inventory",
      title: "Inventory",
      start: at(9, 10),
      end: at(9, 12),
    },
    {
      id: "sample-drive-1",
      type: "Food Drives & Events",
      title: "Food Drive",
      start: at(10, 16),
      end: at(10, 20),
    },
  ];

  for (const e of [
    ...services.map((s) => ({ ...s, type: "Service Date" })),
    ...extraEvents,
  ]) {
    await prisma.event.upsert({
      where: { id: e.id },
      update: {},
      create: {
        id: e.id,
        category: { connect: { name: e.type } },
        status: EventStatus.ACTIVE,
        title: e.title,
        startTime: e.start,
        endTime: e.end,
        note: "Sample event",
        createdBy: "Seed",
        location,
      },
    });
  }

  // Five 15-minute appointment slots per service. The very first slot gets one
  // active and one cancelled booking so the appointments page has examples.
  for (const [index, s] of services.entries()) {
    for (let slot = 0; slot < 5; slot++) {
      const startTime = new Date(s.start.getTime() + slot * 15 * 60_000);
      const endTime = new Date(startTime.getTime() + 15 * 60_000);
      await prisma.appointment.create({
        data: {
          startTime,
          endTime,
          createdBy: "Seed",
          event: { connect: { id: s.id } },
          ...(index === 0 &&
            slot === 0 && {
              bookings: {
                create: [
                  {
                    status: AppointmentBookingStatus.ACTIVE,
                    createdBy: "Seed",
                    household: { connect: { id: HOUSEHOLD_ID } },
                  },
                  {
                    status: AppointmentBookingStatus.CANCELLED,
                    createdBy: "Seed",
                    household: { connect: { id: HOUSEHOLD_ID } },
                  },
                ],
              },
            }),
        },
      });
    }
  }
  console.log("Created sample sites, events and appointments");

  await prisma.contact.deleteMany({});
  await prisma.contact.createMany({
    data: [
      {
        name: "Maria Santos",
        organization: "Valley Wholesale Foods",
        jobTitle: "Account Manager",
        category: "Supplier",
        phone: "(613) 555-0142",
        email: "maria.santos@example.com",
        website: "https://www.example.com",
        city: "Ottawa",
        state: "Ontario",
        country: "Canada",
        notes: "Delivers on Tuesdays. Ask about the surplus produce list.",
      },
      {
        name: "Community Foundation of Ottawa",
        category: "Funder",
        phone: "(613) 555-0188",
        email: "grants@example.org",
        website: "https://www.example.org",
        notes: "Annual grant report due in March.",
      },
      {
        name: "James Whitfield",
        organization: "City of Ottawa",
        jobTitle: "Social Services Liaison",
        category: "Government",
        phone: "(613) 555-0107",
        email: "james.whitfield@example.ca",
      },
      {
        name: "Eastside Family Shelter",
        category: "Partner Agency",
        status: "INACTIVE",
        phone: "(613) 555-0166",
        notes: "Referral partnership paused.",
      },
    ],
  });
  console.log("Created sample contacts");
}

/**
 * Puts The Community Table's volunteer sign-up wording in place of the generic built-in text.
 * Only when nothing has been saved yet, so wording edited in Admin is never overwritten.
 */
async function seedSignupContent() {
  await prisma.signupContent.upsert({
    where: { key: "volunteer-signup" },
    create: { key: "volunteer-signup", content: communityTableSignupContent as never },
    update: {},
  });
}

main()
  .catch((e) => {
    console.error("Seeding error:", e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
