import type { Question, QuestionType, SignupContent } from "../src/lib/volunteerSignupContent.ts";

// SAMPLE DATA: the wording and questions of The Community Table's volunteer application, loaded by
// prisma/seed.ts in place of the generic built-in text (DEFAULT_CONTENT in src/lib/volunteerSignupContent.ts).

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

export const communityTableSignupContent: SignupContent = {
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
