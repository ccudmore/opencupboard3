import { z } from "zod";

// The wording of the public volunteer sign-up page (/volunteer-signup). The questions themselves are
// built into the page; this is what an administrator can change in Admin > Volunteer sign-up:
// titles, intro, question text, help text, the choices and whether an answer is required.
// Only what differs from DEFAULT_CONTENT is stored in the database.

export type QuestionKey =
  | "name"
  | "phone"
  | "email"
  | "address"
  | "about"
  | "values"
  | "mission"
  | "shifts"
  | "foodHandling"
  | "policeCheck"
  | "languages"
  | "interview"
  | "availability"
  | "extra";

export type QuestionKind =
  | "short" // one line of text
  | "long" // several lines of text
  | "single" // one of a list of choices
  | "multi" // any of a list of choices
  | "roles" // the volunteer roles set up in Admin > Volunteer roles
  | "grid"; // the weekly availability grid

export type QuestionMeta = {
  key: QuestionKey;
  kind: QuestionKind;
  /** The page it is on: an index into `pages` */
  page: number;
  /** Always required, so it has no switch */
  alwaysRequired?: boolean;
  /** The choices can be edited, and "Other" can be offered */
  choices?: boolean;
  /** What the admin sees this question called */
  name: string;
};

export const QUESTIONS: QuestionMeta[] = [
  { key: "name", kind: "short", page: 0, alwaysRequired: true, name: "Name" },
  { key: "phone", kind: "short", page: 0, name: "Phone number" },
  { key: "email", kind: "short", page: 0, alwaysRequired: true, name: "Email address" },
  { key: "address", kind: "short", page: 0, name: "Home address" },
  { key: "about", kind: "long", page: 0, name: "About yourself" },
  { key: "values", kind: "single", page: 1, choices: true, name: "Agree to values" },
  { key: "mission", kind: "single", page: 1, choices: true, name: "Mission and vision" },
  { key: "shifts", kind: "roles", page: 2, name: "Roles and shifts" },
  { key: "foodHandling", kind: "single", page: 2, choices: true, name: "Food handling training" },
  { key: "policeCheck", kind: "single", page: 2, choices: true, name: "Police check" },
  { key: "languages", kind: "multi", page: 2, choices: true, name: "Languages spoken" },
  { key: "availability", kind: "grid", page: 3, name: "Weekly availability" },
  { key: "interview", kind: "long", page: 3, name: "Phone interview availability" },
  { key: "extra", kind: "long", page: 3, name: "Anything else" },
];

export type QuestionContent = {
  /** The question. Blank lines start a new paragraph; **bold** and *italic* work. */
  label: string;
  /** Smaller text under the question */
  help: string;
  required: boolean;
  /** For questions with choices */
  choices: string[];
  /** Add an "Other" choice with a box to type in */
  allowOther: boolean;
};

export type SignupContent = {
  formTitle: string;
  contactText: string;
  contactEmail: string;
  introTitle: string;
  intro: string;
  startButton: string;
  /** One title for each page of questions */
  pages: [string, string, string, string];
  nextButton: string;
  backButton: string;
  submitButton: string;
  thanksTitle: string;
  thanks: string;
  questions: Record<QuestionKey, QuestionContent>;
};

const q = (
  label: string,
  o: Partial<Omit<QuestionContent, "label">> = {},
): QuestionContent => ({
  label,
  help: "",
  required: false,
  choices: [],
  allowOther: false,
  ...o,
});

export const DEFAULT_CONTENT: SignupContent = {
  formTitle: "The Community Table volunteer application",
  contactText: "For questions please contact us",
  contactEmail: "volunteers@thecommunitytable.ca",
  introTitle: "About us and Next Steps",
  intro: `Thank you for offering to volunteer with The Community Table, a food bank serving Riverside South, Ottawa, Ontario. We’re dedicated to supporting families in our community facing food challenges. As such, we want to ensure that all our volunteers understand the sensitivities in working with a vulnerable group of people and the importance of upholding our guiding principle of treating all with dignity and respect.  Your interest in joining our team means a lot.

*Please fill out the questions below and let us know your availability for a phone interview. One of our team members will be in touch to schedule a discussion about the next steps in the volunteer application process.*`,
  startButton: "Next",
  pages: [
    "Your Information",
    "Our Mission and Values",
    "How You Can Help",
    "Your Availability",
  ],
  nextButton: "Next",
  backButton: "Back",
  submitButton: "Submit",
  thanksTitle: "Thank you for offering to help.",
  thanks:
    "We have your application. One of our team members will be in touch to schedule a phone interview and talk about the next steps. Once you are approved, you will get an email to set up your sign-in.",
  questions: {
    name: q("Name (First and Last)", { required: true }),
    phone: q("Phone number", { required: true }),
    email: q("Email address", { required: true }),
    address: q("Home address (optional)"),
    about: q(
      "**Tell us a bit about yourself:** What led you to apply for this volunteer position?  We're curious, what relevant volunteer experiences would you bring to our team?",
      { required: true },
    ),
    values: q(
      "While there are many important volunteer roles to fulfill such as sorting, packing and distributing food, the heart of our mission is to serve each guest in need with compassion, ensuring their dignity, respect and privacy are maintained at all times.",
      {
        help: "Do you agree to uphold these values as a member of our team?",
        required: true,
        choices: ["Yes, I agree", "No, I would like to discuss further"],
      },
    ),
    mission: q(
      `Please read our mission and vision statements below. As we are a Christian-run organization, we would like you to understand that we are driven to serve others out of our love for Christ. This does not mean that there is discrimination to the people we serve and the people who wish to volunteer. This does not mean that we will be proselytizing to others. We are neighbours helping neighbours and seek to foster a community that cares for one another.

**Mission (Why do we exist?)** Our mission is to connect neighbours in need to the love of Jesus by providing opportunities for relational connection and receiving essential grocery items. (Matt. 25:37-40, Matt.28:18-20).

**Vision (What do we want to see happen?)** We envision a community where food insecurity is being addressed with compassion, and our neighbours in need are cared for in the love of Christ. (Lk 14:12-14, Jas. 1:27).

**Values (What are our core/guiding principles?)**
- Christ-Centered Compassion: We believe in the life-changing message of Jesus and are motivated by his example to extend compassion to those in need (Matt.9:36, Matt. 25:37-40). Our actions are guided by love for God and love for our neighbour (Matt. 22:37-40), serving all who come to The Community Table, regardless of background, beliefs or circumstances (Lk.10:30-37).
- Dignity and Respect: We believe that everyone is created in the image of God and is worthy of dignity and respect (Gen. 1:27). Therefore, we will uphold the inherent worth and value of every individual, extending the same grace that God in Christ Jesus has extended to us (Matt. 7:12, Matt. 10:8). We desire to care for the whole person (mind, body and soul), honouring each individual’s humanity and uniqueness (Col. 1:28, Rom. 12:10)`,
      {
        help: "I understand and look forward to helping serve others.",
        required: true,
        choices: ["Yes, I understand", "No, I would like to discuss further"],
        allowOther: true,
      },
    ),
    shifts: q(
      "We offer various public-facing and behind-the-scenes shift options. Which shifts are you able and willing to cover?",
      { allowOther: true },
    ),
    foodHandling: q(
      "Proper food handling training is required for some shifts. The $25 course can be reimbursed, and takes about 6 hours to complete with unlimited exam attempts.",
      {
        required: true,
        choices: [
          "I am willing and able to take the food handling course.",
          "I have already completed the food handling course.",
          "No thank you",
        ],
      },
    ),
    policeCheck: q(
      "A Level 2 Criminal Record and Judicial Matters Check is required for volunteer applicants. The fee can be waived when applying with a letter from The Community Table, sponsoring your volunteer role. Which of the following best represents your situation?",
      {
        required: true,
        choices: [
          "I have a valid Level 2 (or higher) police check that is less than 6 months old.",
          "No problem, I can obtain the required police check in a timely manner upon request.",
        ],
        allowOther: true,
      },
    ),
    languages: q(
      "We always strive to provide our guests with the best experience possible, including communicating in their preferred language. Please let us know which languages you are comfortable conversing in at a conversational level:",
      {
        required: true,
        choices: ["English", "French", "Arabic", "Spanish"],
        allowOther: true,
      },
    ),
    interview: q(
      "When are you available for a phone interview?",
      { help: "Days and times that suit you, for example “weekday evenings after 6”." },
    ),
    availability: q("When are you usually available to volunteer?", {
      help: "Tick the times that usually work for you.",
    }),
    extra: q("Anything else we should know? (optional)"),
  },
};

// ---- Checking and merging what an administrator saved ----

const text = (max: number) => z.string().max(max);

const questionSchema = z.object({
  label: text(4000),
  help: text(1000),
  required: z.boolean(),
  choices: z.array(text(300)).max(30),
  allowOther: z.boolean(),
});

export const contentSchema = z.object({
  formTitle: text(200),
  contactText: text(200),
  contactEmail: text(200),
  introTitle: text(200),
  intro: text(6000),
  startButton: text(60),
  pages: z.tuple([text(100), text(100), text(100), text(100)]),
  nextButton: text(60),
  backButton: text(60),
  submitButton: text(60),
  thanksTitle: text(200),
  thanks: text(3000),
  questions: z.object(
    Object.fromEntries(QUESTIONS.map((m) => [m.key, questionSchema])) as Record<
      QuestionKey,
      typeof questionSchema
    >,
  ),
});

/** Tidies what the editor sent: trims, drops empty choices, and makes sure always-required questions stay required. */
export function cleanContent(c: SignupContent): SignupContent {
  const out = structuredClone(c);
  for (const m of QUESTIONS) {
    const x = out.questions[m.key];
    x.label = x.label.trim();
    x.help = x.help.trim();
    x.choices = x.choices.map((s) => s.trim()).filter(Boolean);
    if (m.alwaysRequired) x.required = true;
    if (!m.choices) {
      x.choices = [];
      if (m.key !== "shifts") x.allowOther = false;
    }
  }
  return out;
}

/**
 * The text to use: the built-in text with whatever was saved laid on top. Anything saved that doesn't
 * fit (an old or damaged value) is ignored, so the page always has something to show.
 */
export function mergeContent(saved: unknown): SignupContent {
  const merged = structuredClone(DEFAULT_CONTENT);
  if (!saved || typeof saved !== "object") return merged;
  const s = saved as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  for (const k of [
    "formTitle",
    "contactText",
    "contactEmail",
    "introTitle",
    "intro",
    "startButton",
    "nextButton",
    "backButton",
    "submitButton",
    "thanksTitle",
    "thanks",
  ] as const) {
    const v = str(s[k]);
    if (v !== undefined) merged[k] = v;
  }
  if (Array.isArray(s.pages))
    merged.pages = merged.pages.map((d, i) => str(s.pages instanceof Array ? s.pages[i] : undefined) ?? d) as SignupContent["pages"];
  const sq = s.questions;
  if (sq && typeof sq === "object") {
    for (const m of QUESTIONS) {
      const v = (sq as Record<string, unknown>)[m.key];
      if (!v || typeof v !== "object") continue;
      const o = v as Record<string, unknown>;
      const d = merged.questions[m.key];
      if (typeof o.label === "string") d.label = o.label;
      if (typeof o.help === "string") d.help = o.help;
      if (typeof o.required === "boolean") d.required = o.required;
      if (typeof o.allowOther === "boolean") d.allowOther = o.allowOther;
      if (Array.isArray(o.choices) && o.choices.every((c) => typeof c === "string"))
        d.choices = o.choices as string[];
    }
  }
  return cleanContent(merged);
}

/** What differs from the built-in text, so a later change to the built-in text still reaches pages that were never edited. */
export function contentDiff(c: SignupContent): Record<string, unknown> | null {
  const a = JSON.stringify(c);
  if (a === JSON.stringify(DEFAULT_CONTENT)) return null;
  return structuredClone(c) as unknown as Record<string, unknown>;
}

// ---- Light formatting for question text: paragraphs, "- " bullets, **bold**, *italic* ----

export type RichSpan = { text: string; bold?: boolean; italic?: boolean };
export type RichBlock =
  | { type: "p"; spans: RichSpan[] }
  | { type: "ul"; items: RichSpan[][] };

function spans(line: string): RichSpan[] {
  const out: RichSpan[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g;
  let last = 0;
  for (let m = re.exec(line); m; m = re.exec(line)) {
    if (m.index > last) out.push({ text: line.slice(last, m.index) });
    out.push(m[1] !== undefined ? { text: m[1], bold: true } : { text: m[2], italic: true });
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last) });
  return out;
}

export function parseRich(input: string): RichBlock[] {
  const blocks: RichBlock[] = [];
  for (const chunk of input.split(/\n\s*\n/)) {
    const lines = chunk.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim());
    let para: string[] = [];
    let list: RichSpan[][] = [];
    const flushPara = () => {
      if (para.length) blocks.push({ type: "p", spans: spans(para.join(" ")) });
      para = [];
    };
    const flushList = () => {
      if (list.length) blocks.push({ type: "ul", items: list });
      list = [];
    };
    for (const l of lines) {
      const bullet = /^\s*[-•]\s+(.*)$/.exec(l);
      if (bullet) {
        flushPara();
        list.push(spans(bullet[1]));
      } else {
        flushList();
        para.push(l.trim());
      }
    }
    flushPara();
    flushList();
  }
  return blocks;
}

/** The question without formatting marks, for saving next to an answer. */
export const plainText = (s: string) =>
  s.replace(/\*\*(.+?)\*\*|\*(.+?)\*/g, "$1$2").replace(/\s+/g, " ").trim();
