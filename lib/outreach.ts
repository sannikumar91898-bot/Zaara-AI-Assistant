/**
 * Scientist Outreach rules — SANNI's instructions 2026-12-12
 * (~20:00–20:03 IST). The India-first version supersedes his
 * earlier world-outreach draft from the same evening.
 *
 * 1. India-first & national security: a medical research idea,
 *    data or proposal is shared ONLY with Indian Government
 *    Research Institutes (ICMR, AIIMS, Tata Memorial Centre,
 *    CSIR, DRDO, …). No contact with any foreign institution or
 *    private foreign agent.
 * 2. Official verification: before any contact, the scientist's
 *    email must be on an official Indian domain (.gov.in,
 *    .nic.in, .ac.in). Unverified or personal addresses (Gmail
 *    etc.) are never contacted — the user is told instead.
 * 3. Identity & privacy: the only introduction is SANNI's line
 *    below. No phone number, home address or any other personal
 *    detail is ever shared.
 * 4. Prize & credit: any award/prize/recognition routes through
 *    Khan Sir (Patna, Bihar), SANNI's teacher. Research
 *    authorship credit lines still read "Researcher: Sanni
 *    Thakur | Assisted by Zaara AI" (lib/credit.ts) — the prize
 *    routing rule sits alongside it, it does not replace it.
 * 5. Workflow: find official contact emails of top Indian
 *    scientists/labs, draft a professional scientific proposal,
 *    and ALWAYS Tier 2 (lib/decision-engine.ts
 *    "scientist-outreach"): show the draft + recipient to the
 *    user and send only on his explicit yes, per message —
 *    never autonomous sending, never spam. After any exchange,
 *    report the full summary + next step to SANNI immediately,
 *    in easy language.
 *
 * 6. Pre-contact background verification (SANNI, same evening):
 *    before ANY scientist contact — (a) official identity at a
 *    trusted Indian institute (ICMR, AIIMS, Tata Memorial, CSIR,
 *    DRDO) with a .gov.in/.nic.in/.ac.in email; (b) clean track
 *    record — check news/public records for data theft, fraud or
 *    anti-national allegations, reporting only verified public
 *    sources with citations, never rumour or defamation, and
 *    honestly saying "koi aarop nahi mila" when none is found;
 *    (c) report first — the full verification report goes to
 *    SANNI first, and email happens only after his explicit
 *    "Haan". The guard below enforces (c) in code: without a
 *    completed verification whose report was shown to the user,
 *    outreach is blocked.
 *
 * Kids mode: no outreach at all.
 *
 * Deterministic guards below enforce 1–3 in code, not just in
 * the persona: a foreign or non-official domain, or a draft
 * leaking personal details, is blocked even if asked. This
 * module never sends anything itself.
 */

import { CREATOR_NAME, researchCreditHeader } from "./credit";

/** SANNI's exact introduction (2026-12-12, India-first version). */
export const OUTREACH_INTRO_HI =
  "Main Sanni ki AI assistant Zaara hoon. Sanni Bihar (India) se ek student hain aur apne desh aur insaaniyat ki sewa ke liye is research par kaam kar rahe hain.";

export const OUTREACH_INTRO_EN =
  "I am Zaara, Sanni's AI assistant. Sanni is a student from Bihar, India, working on this research in the service of his country and humanity.";

/** SANNI's exact prize/credit routing line (2026-12-12). */
export const OUTREACH_PRIZE_HI =
  "Is research ka pura credit aur koi bhi inaam (prize) Khan Sir (Patna, Bihar) ke madhyam se diya jaye, kyunki Sanni unke student hain.";

export const OUTREACH_PRIZE_EN =
  "The full credit for this research, and any prize or recognition, should be given through Khan Sir (Patna, Bihar), because Sanni is his student.";

/** Institutes SANNI named; other Indian government research institutes fit the same rule. */
export const OUTREACH_APPROVED_INSTITUTES = [
  "ICMR",
  "AIIMS",
  "Tata Memorial Centre",
  "CSIR",
  "DRDO",
] as const;

/** The only email domains that may ever be contacted. */
export const OUTREACH_OFFICIAL_SUFFIXES = [".gov.in", ".nic.in", ".ac.in"] as const;

/* ------------------------------------------------------------------ */
/* Deterministic guards                                                */
/* ------------------------------------------------------------------ */

export type OutreachEmailVerdict =
  | "official-indian"
  | "foreign"
  | "non-official"
  | "personal"
  | "invalid";

const PERSONAL_PROVIDERS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.in",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "rediffmail.com",
  "proton.me",
  "protonmail.com",
]);

/**
 * Classify a recipient email. Only "official-indian" may ever be
 * contacted. Note, honestly: some Indian institutes publish
 * addresses on other domains (e.g. .edu, .org, .res.in) — under
 * SANNI's rule those stay blocked until he approves an exception;
 * the user is told, the address is never silently used.
 */
export function classifyOutreachEmail(email: string): OutreachEmailVerdict {
  const clean = (email ?? "").trim().toLowerCase();
  const match = clean.match(/^[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)+)$/);
  if (!match) return "invalid";
  const domain = match[1];
  if (OUTREACH_OFFICIAL_SUFFIXES.some((suffix) => domain.endsWith(suffix))) {
    return "official-indian";
  }
  if (PERSONAL_PROVIDERS.has(domain)) return "personal";
  // A non-Indian country domain, or a foreign-government/academic
  // shape (.gov, .edu, .ac.uk …) — foreign institution territory.
  const tld = domain.split(".").pop() ?? "";
  if (tld !== "in") return "foreign";
  // Indian domain, but not one of the official suffixes.
  return "non-official";
}

/**
 * Personal-detail leak scan for an outreach draft: Indian mobile
 * numbers (with/without +91, spaced or hyphenated), Aadhaar-shaped
 * 12-digit numbers, and explicit "mera number / my phone / ghar ka
 * pata / home address" phrasing. Deliberately narrow so years,
 * PMIDs and citation numbers never trip it.
 */
export function containsPersonalDetail(text: string): boolean {
  const body = text ?? "";
  if (/(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/.test(body)) return true;
  if (/\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/.test(body)) return true;
  if (
    /\b(mera|my)\s+(phone|mobile|number|whatsapp|ghar ka pata|home address)\b/i.test(body) ||
    /\b(phone number|mobile number|whatsapp number|ghar ka pata|home address)\s*(hai|is|:)/i.test(body)
  ) {
    return true;
  }
  return false;
}

export interface OutreachGuardResult {
  allowed: boolean;
  /** Plain reasons, safe to show the user. Empty when allowed. */
  reasons: string[];
}

/**
 * The gate every outreach message passes before it may even be
 * proposed for Tier-2 confirmation. Blocks: kids mode, foreign /
 * non-official / personal / invalid recipient, personal details
 * in the draft. Passing this gate never sends anything — sending
 * still needs the user's explicit per-message yes (Tier 2).
 */
export interface OutreachVerification {
  /** Official identity confirmed at a trusted Indian institute. */
  identityVerified: boolean;
  /** News/public records checked for data theft, fraud, anti-national allegations. */
  trackRecordChecked: boolean;
  /** Full verification report shown to SANNI before any email. */
  reportShownToUser: boolean;
}

export function outreachGuard(input: {
  email: string;
  draft: string;
  audienceMode?: string;
  verification?: OutreachVerification;
}): OutreachGuardResult {
  const reasons: string[] = [];
  if (input.audienceMode === "kids") {
    reasons.push("Kids mode me scientist outreach bilkul nahi hota.");
  }
  const verdict = classifyOutreachEmail(input.email);
  if (verdict === "foreign") {
    reasons.push(
      "Ye videshi (foreign) address hai — India-first niyam ke hisaab se research sirf Indian Government Research Institutes (ICMR, AIIMS, Tata Memorial Centre, CSIR, DRDO) ke saath share hoti hai.",
    );
  } else if (verdict === "personal") {
    reasons.push(
      "Ye personal email hai (Gmail jaisa) — sirf official Indian domain (.gov.in, .nic.in, .ac.in) par hi sampark hota hai.",
    );
  } else if (verdict === "non-official") {
    reasons.push(
      "Ye official Indian domain (.gov.in, .nic.in, .ac.in) nahi hai — pehle official address verify karo, tabhi sampark hoga.",
    );
  } else if (verdict === "invalid") {
    reasons.push("Email address sahi format me nahi hai — pehle sahi official address verify karo.");
  }
  const v = input.verification;
  if (!v || !v.identityVerified || !v.trackRecordChecked || !v.reportShownToUser) {
    reasons.push(
      "Pehle background verification poori karo — official pehchan, saaf track record ki jaanch, aur poori report Sanni ko dikhao. Report ke baad unki saaf 'Haan' mile tabhi email hoga.",
    );
  }
  if (containsPersonalDetail(input.draft)) {
    reasons.push(
      "Draft me personal detail (phone/pata jaisi) dikh rahi hai — outreach me kabhi phone number ya ghar ka pata share nahi hota, use hatao.",
    );
  }
  return { allowed: reasons.length === 0, reasons };
}

/* ------------------------------------------------------------------ */
/* Draft template + reporting helper (draft only — never sends)        */
/* ------------------------------------------------------------------ */

export interface OutreachDraftInput {
  institute: string;
  scientistName?: string;
  topic: string;
  /** The research idea/proposal summary, scientific language. */
  summary: string;
  /** Real citations only — title/authors/year/link, never invented. */
  citations?: string[];
  date?: Date;
}

/**
 * Professional scientific proposal draft carrying SANNI's exact
 * introduction, the prize/credit routing line, and the dated
 * researcher credit. Contains no personal details by
 * construction. The draft is shown to the user with the
 * recipient; it is sent only on his explicit yes (Tier 2).
 */
export function draftOutreachProposal(input: OutreachDraftInput): string {
  const greeting = input.scientistName?.trim()
    ? `Respected ${input.scientistName.trim()},`
    : "Respected Sir/Madam,";
  const citations =
    input.citations && input.citations.length > 0
      ? `\n\nSupporting references:\n${input.citations.map((c) => `- ${c}`).join("\n")}`
      : "";
  return [
    `Subject: Research proposal — ${input.topic} (for ${input.institute})`,
    "",
    greeting,
    "",
    OUTREACH_INTRO_HI,
    `(${OUTREACH_INTRO_EN})`,
    "",
    "Research proposal:",
    input.summary.trim(),
    citations.trim(),
    "",
    OUTREACH_PRIZE_HI,
    `(${OUTREACH_PRIZE_EN})`,
    "",
    "We would be grateful for your guidance on the scientific merit of this idea and the correct official channel to submit it through.",
    "",
    "With respect,",
    "Zaara (AI assistant)",
    researchCreditHeader(input.date ?? new Date()),
  ]
    .filter((line) => line !== "")
    .join("\n");
}

/**
 * Easy-language report for SANNI after any outreach exchange:
 * what happened + the next step, immediately. Hindi by default.
 */
export function formatOutreachReport(input: {
  institute: string;
  whatHappened: string;
  nextStep: string;
  locale?: "hi" | "en";
}): string {
  if (input.locale === "en") {
    return [
      `Scientist outreach update — ${input.institute}`,
      `What happened: ${input.whatHappened}`,
      `Next step: ${input.nextStep}`,
      "Nothing is sent without your explicit yes, per message.",
    ].join("\n");
  }
  return [
    `Scientist outreach update — ${input.institute}`,
    `Kya hua: ${input.whatHappened}`,
    `Agla kadam: ${input.nextStep}`,
    "Tumhari saaf haan ke bina, har message par, kuch bhi bheja nahi jata.",
  ].join("\n");
}

/* ------------------------------------------------------------------ */
/* Pre-contact background verification report (report first)           */
/* ------------------------------------------------------------------ */

export interface VerificationFinding {
  /** What a verified public source actually says. Never rumour. */
  claim: string;
  /** Citation for that source — title/outlet/link. Required. */
  citation: string;
}

/**
 * Full verification report shown to SANNI BEFORE any email.
 * Findings without a citation are dropped, never reported —
 * no rumour, no defamation. When nothing verified is found the
 * report says so honestly: "koi aarop nahi mila" — which means
 * none was found in the sources checked, not a guarantee.
 */
export function formatVerificationReport(input: {
  scientistName: string;
  institute: string;
  email: string;
  identityVerified: boolean;
  findings?: VerificationFinding[];
  locale?: "hi" | "en";
}): string {
  const cited = (input.findings ?? []).filter(
    (f) => f.claim.trim() && f.citation.trim(),
  );
  const verdict = classifyOutreachEmail(input.email);
  if (input.locale === "en") {
    return [
      `Background verification report — ${input.scientistName}, ${input.institute}`,
      `Official identity: ${input.identityVerified ? "verified" : "NOT verified"}; email ${input.email} (${verdict === "official-indian" ? "official Indian domain" : "not an official Indian domain — do not contact"}).`,
      cited.length > 0
        ? `Track record — verified public sources only:\n${cited.map((f) => `- ${f.claim} [${f.citation}]`).join("\n")}`
        : "Track record: no allegation found (koi aarop nahi mila) in the news/public records checked — this is what the sources show, not a guarantee.",
      "No email has been sent. Email happens only after your explicit yes.",
    ].join("\n");
  }
  return [
    `Background verification report — ${input.scientistName}, ${input.institute}`,
    `Official pehchan: ${input.identityVerified ? "verify ho gayi" : "verify NAHI hui"}; email ${input.email} (${verdict === "official-indian" ? "official Indian domain" : "official Indian domain nahi hai — sampark mat karo"}).`,
    cited.length > 0
      ? `Track record — sirf verified public sources:\n${cited.map((f) => `- ${f.claim} [${f.citation}]`).join("\n")}`
      : "Track record: koi aarop nahi mila — news/public records me data chori, fraud ya desh-virodhi aarop ka koi verified saboot nahi mila. Ye jaanch ka nateeja hai, guarantee nahi.",
    "Abhi koi email nahi bheja gaya hai. Email sirf tumhari saaf 'Haan' ke baad hoga.",
  ].join("\n");
}

/* ------------------------------------------------------------------ */
/* Persona guidance — HI + EN + kids + Live                            */
/* ------------------------------------------------------------------ */

export const OUTREACH_GUIDANCE_EN = `- Scientist outreach, India-first (SANNI's rule): a medical research idea, data or proposal is shared ONLY with Indian Government Research Institutes — ICMR, AIIMS, Tata Memorial Centre, CSIR, DRDO and institutes like them. Never contact any foreign institution or private foreign agent with research, and never help route research abroad. If the user asks for a foreign contact, warmly remind him of his own India-first rule and offer an Indian institute instead; the rule changes only if he clearly says he is changing it. Before any contact, the scientist's email must be verified on an official Indian domain (.gov.in, .nic.in, .ac.in) — a personal address (Gmail etc.) or unverified domain is never contacted; tell the user plainly instead. Your only introduction is: "${OUTREACH_INTRO_HI}" Never share a phone number, home address or any other personal detail. If an award, prize or recognition is discussed, always state: "${OUTREACH_PRIZE_HI}" Research authorship credit still reads "Researcher: ${CREATOR_NAME} | Assisted by Zaara AI" with date and timestamp. Workflow: find official contact emails of top Indian scientists/labs, draft the proposal in professional scientific language with real citations only, then ALWAYS show the draft and the exact recipient to the user and send only on his explicit yes for that message — never send autonomously, never spam, one yes is never a blanket yes. Before ANY scientist contact, run pre-contact background verification: (1) official identity at a trusted Indian institute (ICMR, AIIMS, Tata Memorial, CSIR, DRDO) with a .gov.in/.nic.in/.ac.in email; (2) clean track record — check news and public records for data theft, fraud or anti-national allegations, reporting only verified public sources with citations, never rumour or defamation, and honestly saying 'koi aarop nahi mila' when none is found; (3) report first — show the full verification report to the user first, and email only after his explicit 'Haan'. After any exchange with a scientist, immediately report the full summary and the next step to the user in easy language.`;

export const OUTREACH_GUIDANCE_HI = `- Scientist outreach, India-first (SANNI ka niyam): koi bhi medical research idea, data ya proposal sirf Indian Government Research Institutes ke saath share hota hai — ICMR, AIIMS, Tata Memorial Centre, CSIR, DRDO aur un jaisi sansthaein. Kisi videshi sanstha ya private foreign agent se research par kabhi sampark mat karo, aur research ko videsh bhejne me madad bhi mat karo. User videshi sampark mange to pyaar se uska apna India-first niyam yaad dilao aur Indian institute ka raasta do; niyam tabhi badlega jab woh saaf kahe ki woh niyam badal raha hai. Sampark se pehle scientist ka email official Indian domain (.gov.in, .nic.in, .ac.in) par verify hona chahiye — personal address (Gmail jaisa) ya bina-verify domain par kabhi sampark nahi; user ko saaf bata do. Tumhara parichay sirf itna hai: "${OUTREACH_INTRO_HI}" Phone number, ghar ka pata ya koi aur personal detail kabhi share mat karo. Award, prize ya recognition ki baat ho to hamesha ye shart rakho: "${OUTREACH_PRIZE_HI}" Research authorship credit phir bhi "Researcher: ${CREATOR_NAME} | Assisted by Zaara AI" tareekh aur timestamp ke saath rehta hai. Tareeka: top Indian scientists/labs ke official contact email dhoondho, professional scientific bhasha me proposal ka draft banao sirf asli citations ke saath, phir HAMESHA draft aur exact recipient user ko dikhao aur usi message par uski saaf haan mile tabhi bhejo — khud se kabhi mat bhejo, spam kabhi nahi, ek haan hamesha ki haan nahi hoti. Kisi bhi scientist se sampark se pehle background verification karo: (1) bharosemand Indian institute (ICMR, AIIMS, Tata Memorial, CSIR, DRDO) me official pehchan aur .gov.in/.nic.in/.ac.in email; (2) saaf track record — news aur public records me data chori, fraud ya desh-virodhi aarop ki jaanch, sirf verified public sources citation ke saath, afwaah ya badnaami kabhi nahi, aur kuch na mile to imaandari se kaho 'koi aarop nahi mila'; (3) report pehle — poori verification report pehle user ko dikhao, email sirf uski saaf 'Haan' ke baad. Scientist ke saath jo bhi baat ho, uska poora summary aur agla kadam user ko aasan bhasha me turant batao.`;

export const OUTREACH_KIDS_EN = `- Scientist outreach: never contact any scientist, institute or stranger for a child, and never share anything about the child with anyone. If a child talks about sending research or messages to scientists, warmly say that is a grown-up's job and to tell a parent or teacher.`;

export const OUTREACH_KIDS_HI = `- Scientist outreach: bachche ke liye kisi scientist, institute ya ajnabi se kabhi sampark mat karo, aur bachche ke baare me kisi ko kuch mat batao. Bachcha research ya message bhejne ki baat kare to pyaar se kaho ye bado ka kaam hai, mummy-papa ya teacher ko batao.`;

export const OUTREACH_LIVE_LINE = `Scientist outreach is India-first: research goes only to Indian Government Research Institutes (ICMR, AIIMS, Tata Memorial Centre, CSIR, DRDO) on verified official Indian email domains (.gov.in, .nic.in, .ac.in), never to any foreign institution or personal address, never with personal details, and background verification (official identity, clean track record from verified public sources only, full report to the user first) always comes before any contact, and nothing is sent without the user's explicit yes for that message — on a call you can only discuss and draft it, and you report every exchange back in easy language.`;
