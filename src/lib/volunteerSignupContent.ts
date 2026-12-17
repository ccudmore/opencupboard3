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
  formTitle: "Volunteer application",
  contactText: "",
  contactEmail: "",
  introTitle: "Welcome",
  intro: `Thank you for offering to volunteer with OpenCupboard. We rely on volunteers to serve our community, and your interest means a lot.

*Please fill out the next pages and let us know when you are available. One of our team members will be in touch about the next steps.*`,
  startButton: "Next",
  detailsTitle: "Your Information",
  detailsIntro: "",
  phoneRequired: true,
  languagesLabel:
    "Which languages are you comfortable speaking with the people we serve?",
  languageChoices: ["English", "French"],
  languagesRequired: true,
  rolesLabel: "Which roles are you able and willing to cover?",
  rolesHelp: "",
  availabilityLabel: "When are you usually available to volunteer?",
  availabilityHelp: "Tick the times that usually work for you.",
  questionsTitle: "A Few Questions",
  questionsIntro: "",
  questions: [
    qn(
      "about",
      "long",
      "**Tell us a bit about yourself:** What led you to apply, and what relevant experience would you bring to our team?",
      { required: true },
    ),
    qn(
      "values",
      "single",
      "Our volunteers treat everyone we serve with dignity, respect and privacy.",
      {
        help: "Do you agree to uphold these values as a member of our team?",
        required: true,
        choices: ["Yes, I agree", "No, I would like to discuss further"],
      },
    ),
    qn("extra", "long", "Anything else we should know?"),
  ],
  nextButton: "Next",
  backButton: "Back",
  submitButton: "Submit",
  thanksTitle: "Thank you for offering to help.",
  thanks:
    "We have your application. One of our team members will be in touch about the next steps. Once you are approved, you will get an email to set up your sign-in.",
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
