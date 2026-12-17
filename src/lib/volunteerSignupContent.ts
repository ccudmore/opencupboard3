import { z } from "zod";

// The public volunteer sign-up (/volunteer-signup) has three pages:
//   1. a welcome page (text only),
//   2. "your details": fixed questions that create the pending volunteer (name, contact, languages, roles, availability),
//   3. a questionnaire: any questions an administrator sets up. Its answers are only saved as a record next to the
//      application; nothing else in the app reads them.
// This file holds the wording and the questionnaire, which an administrator edits in Admin > Volunteer sign-up.
// The built-in text below is used until something is saved there.

export type QuestionType =
  | "single" // one of a list of choices
  | "multi" // any of a list of choices
  | "short" // one line of text
  | "long" // several lines of text
  | "statement"; // text to read, with nothing to answer

export const QUESTION_TYPES: { value: QuestionType; name: string }[] = [
  { value: "single", name: "Choose one" },
  { value: "multi", name: "Choose any" },
  { value: "short", name: "Short answer" },
  { value: "long", name: "Long answer" },
  { value: "statement", name: "Text to read (no answer)" },
];

export type Question = {
  /** Stays the same when the wording changes, so answers can be matched to their question */
  id: string;
  type: QuestionType;
  /** The question. Blank lines start a new paragraph; "- " starts a bullet; **bold** and *italic* work. */
  label: string;
  /** Smaller text under the question */
  help: string;
  required: boolean;
  /** For "choose one" and "choose any" */
  choices: string[];
  /** Add an "Other" choice with a box to type in */
  allowOther: boolean;
};

export type SignupContent = {
  formTitle: string;
  contactText: string;
  contactEmail: string;
  // page 1
  introTitle: string;
  intro: string;
  startButton: string;
  // page 2
  detailsTitle: string;
  detailsIntro: string;
  phoneRequired: boolean;
  languagesLabel: string;
  languageChoices: string[];
  languagesRequired: boolean;
  rolesLabel: string;
  rolesHelp: string;
  availabilityLabel: string;
  availabilityHelp: string;
  // page 3
  questionsTitle: string;
  questionsIntro: string;
  questions: Question[];
  // buttons and the end
  nextButton: string;
  backButton: string;
  submitButton: string;
  thanksTitle: string;
  thanks: string;
};

const qn = (
  id: string,
  type: QuestionType,
  label: string,
  o: Partial<Omit<Question, "id" | "type" | "label">> = {},
): Question => ({
  id,
  type,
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
  detailsTitle: "Your Information",
  detailsIntro: "",
  phoneRequired: true,
  languagesLabel:
    "We always strive to provide our guests with the best experience possible, including communicating in their preferred language. Please let us know which languages you are comfortable conversing in at a conversational level:",
  languageChoices: ["English", "French", "Arabic", "Spanish"],
  languagesRequired: true,
  rolesLabel:
    "We offer various public-facing and behind-the-scenes shift options. Which roles are you able and willing to cover?",
  rolesHelp: "",
  availabilityLabel: "When are you usually available to volunteer?",
  availabilityHelp: "Tick the times that usually work for you.",
  questionsTitle: "A Few Questions",
  questionsIntro: "",
  questions: [
    qn(
      "about",
      "long",
      "**Tell us a bit about yourself:** What led you to apply for this volunteer position?  We're curious, what relevant volunteer experiences would you bring to our team?",
      { required: true },
    ),
    qn(
      "values",
      "single",
      "While there are many important volunteer roles to fulfill such as sorting, packing and distributing food, the heart of our mission is to serve each guest in need with compassion, ensuring their dignity, respect and privacy are maintained at all times.",
      {
        help: "Do you agree to uphold these values as a member of our team?",
        required: true,
        choices: ["Yes, I agree", "No, I would like to discuss further"],
      },
    ),
    qn(
      "mission",
      "single",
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
    qn(
      "foodHandling",
      "single",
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
    qn(
      "policeCheck",
      "single",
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
    qn("interview", "long", "When are you available for a phone interview?", {
      help: "Days and times that suit you, for example “weekday evenings after 6”.",
    }),
    qn("extra", "long", "Anything else we should know?"),
  ],
  nextButton: "Next",
  backButton: "Back",
  submitButton: "Submit",
  thanksTitle: "Thank you for offering to help.",
  thanks:
    "We have your application. One of our team members will be in touch to schedule a phone interview and talk about the next steps. Once you are approved, you will get an email to set up your sign-in.",
};

// ---- Checking and merging what an administrator saved ----

const text = (max: number) => z.string().max(max);

const questionSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/),
  type: z.enum(["single", "multi", "short", "long", "statement"]),
  label: text(6000),
  help: text(1000),
  required: z.boolean(),
  choices: z.array(text(300)).max(40),
  allowOther: z.boolean(),
});

export const MAX_QUESTIONS = 40;

export const contentSchema = z.object({
  formTitle: text(200),
  contactText: text(200),
  contactEmail: text(200),
  introTitle: text(200),
  intro: text(6000),
  startButton: text(60),
  detailsTitle: text(200),
  detailsIntro: text(3000),
  phoneRequired: z.boolean(),
  languagesLabel: text(1000),
  languageChoices: z.array(text(60)).max(40),
  languagesRequired: z.boolean(),
  rolesLabel: text(1000),
  rolesHelp: text(1000),
  availabilityLabel: text(1000),
  availabilityHelp: text(1000),
  questionsTitle: text(200),
  questionsIntro: text(3000),
  questions: z.array(questionSchema).max(MAX_QUESTIONS),
  nextButton: text(60),
  backButton: text(60),
  submitButton: text(60),
  thanksTitle: text(200),
  thanks: text(3000),
});

/** Tidies what the editor sent: trims, drops empty choices, gives every question a unique id, and keeps choices only where they are used. */
export function cleanContent(c: SignupContent): SignupContent {
  const out = structuredClone(c);
  out.languageChoices = [
    ...new Set(out.languageChoices.map((s) => s.trim()).filter(Boolean)),
  ];
  const seen = new Set<string>();
  out.questions = out.questions.map((q) => {
    let id = q.id;
    while (seen.has(id)) id = `${id}x`.slice(0, 40);
    seen.add(id);
    const hasChoices = q.type === "single" || q.type === "multi";
    return {
      ...q,
      id,
      label: q.label.trim(),
      help: q.help.trim(),
      choices: hasChoices
        ? [...new Set(q.choices.map((s) => s.trim()).filter(Boolean))]
        : [],
      allowOther: hasChoices ? q.allowOther : false,
      required: q.type === "statement" ? false : q.required,
    };
  });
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
  const m = merged as unknown as Record<string, unknown>;
  for (const [k, d] of Object.entries(DEFAULT_CONTENT)) {
    if (k === "questions") continue;
    const v = s[k];
    if (typeof d === "string" && typeof v === "string") m[k] = v;
    else if (typeof d === "boolean" && typeof v === "boolean") m[k] = v;
    else if (
      Array.isArray(d) &&
      Array.isArray(v) &&
      v.every((x) => typeof x === "string")
    )
      m[k] = v;
  }
  // The questionnaire is replaced as a whole: the saved list, if it is a valid one
  const qs = z.array(questionSchema).max(MAX_QUESTIONS).safeParse(s.questions);
  if (qs.success) merged.questions = qs.data;
  return cleanContent(merged);
}

/** What to store: nothing when it is the built-in text, so a later improvement to that text still reaches pages that were never edited. */
export function contentDiff(c: SignupContent): Record<string, unknown> | null {
  if (JSON.stringify(c) === JSON.stringify(DEFAULT_CONTENT)) return null;
  return structuredClone(c) as unknown as Record<string, unknown>;
}

/** A new id for a question added in the editor */
export const newQuestionId = () =>
  `q${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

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
    out.push(
      m[1] !== undefined
        ? { text: m[1], bold: true }
        : { text: m[2], italic: true },
    );
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last) });
  return out;
}

export function parseRich(input: string): RichBlock[] {
  const blocks: RichBlock[] = [];
  for (const chunk of input.split(/\n\s*\n/)) {
    const lines = chunk
      .split("\n")
      .map((l) => l.trimEnd())
      .filter((l) => l.trim());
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
  s
    .replace(/\*\*(.+?)\*\*|\*(.+?)\*/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
