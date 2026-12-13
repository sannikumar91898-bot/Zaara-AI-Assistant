/**
 * Phase 21 — Document Banana (2026-12-13).
 *
 * Report / letter / notes / application documents made in chat,
 * free-first in the browser: markdown the user can copy, download
 * as .md or .txt, and keep on this device (last 10). Every document
 * carries Sanni's credit. Templates are honest skeletons — where
 * facts are missing they show [yahan likho] placeholders instead of
 * invented detail. Kids mode: document is made but never saved.
 */
import type { ChatSession } from "./types";
import { summarizeSession } from "./long-memory";

export const DOCUMENTS_KEY = "zaara.documents.v1";
export const MAX_DOCUMENTS = 10;

export type DocumentKind = "report" | "letter" | "notes" | "application";

export interface ZaaraDocument {
  id: string;
  kind: DocumentKind;
  title: string;
  markdown: string;
  createdAt: number;
  author: string;
}

export const DOCUMENT_TEMPLATES: Record<DocumentKind, { labelEn: string; labelHi: string; sections: string[] }> = {
  report: { labelEn: "Report", labelHi: "Report", sections: ["Parichay / Introduction", "Mukhya baatein / Key points", "Vishleshan / Analysis", "Natija / Conclusion"] },
  letter: { labelEn: "Letter", labelHi: "Patra", sections: ["Sambodhan / Salutation", "Mukhya baat / Main matter", "Anurodh / Request", "Samapan / Closing"] },
  notes: { labelEn: "Notes", labelHi: "Notes", sections: ["Mukhya bindu / Key points", "Yaad rakhne wali baatein / Remember", "Agla kadam / Next step"] },
  application: { labelEn: "Application", labelHi: "Aavedan", sections: ["Vishay / Subject", "Nivedan / Request", "Kaaran / Reason", "Dhanyavaad / Thanks"] },
};

export function documentCredit(date = new Date()): string {
  return `Researcher: Sanni Thakur | Assisted by Zaara AI | ${date.toISOString().slice(0, 10)}`;
}

/**
 * Build a document. `body` is the user's own content when given;
 * without it the template shows honest placeholders — Zaara never
 * invents facts to fill a report.
 */
export function buildDocument(input: {
  kind: DocumentKind;
  title: string;
  body?: string;
  locale?: "hi" | "en";
  now?: number;
}): ZaaraDocument {
  const now = input.now ?? Date.now();
  const title = (input.title || DOCUMENT_TEMPLATES[input.kind].labelEn).trim().slice(0, 120);
  const body = (input.body ?? "").trim();
  const sections = DOCUMENT_TEMPLATES[input.kind].sections;
  const lines: string[] = [`# ${title}`, "", documentCredit(new Date(now)), ""];
  if (body) {
    lines.push(body, "");
  } else {
    for (const section of sections) {
      lines.push(`## ${section}`, "", "[yahan apni baat likho — Zaara andaze se tathya nahi bharegi]", "");
    }
  }
  lines.push("---", "Created & Architected by Sanni Thakur | Assisted by Zaara AI");
  return {
    id: `doc-${now}`,
    kind: input.kind,
    title,
    markdown: lines.join("\n"),
    createdAt: now,
    author: "Sanni Thakur",
  };
}

/** Notes document from the current chat (extractive, honest). */
export function documentFromChat(session: ChatSession, locale: "hi" | "en" = "hi"): ZaaraDocument {
  const summary = summarizeSession(session);
  const points = summary
    ? summary.summary
    : session.messages.filter((m) => m.role === "user").slice(0, 5).map((m) => `• ${m.text.trim().slice(0, 200)}`).join("\n");
  return buildDocument({
    kind: "notes",
    title: locale === "hi" ? `Chat notes — ${session.title}` : `Chat notes — ${session.title}`,
    body: points || "[is chat me abhi notes layak baat nahi hai]",
    locale,
  });
}

export function documentFileName(doc: ZaaraDocument, format: "md" | "txt"): string {
  const clean = doc.title.replace(/[^A-Za-z0-9\u0900-\u097F]+/g, "-").replace(/^-+|-+$/g, "") || "document";
  return `zaara-${doc.kind}-${clean}.${format}`;
}

/** Download in the browser. Returns filename or null. Nothing uploads. */
export function downloadDocument(doc: ZaaraDocument, format: "md" | "txt" = "md"): string | null {
  if (typeof document === "undefined") return null;
  try {
    const filename = documentFileName(doc, format);
    const blob = new Blob([doc.markdown], { type: format === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return filename;
  } catch {
    return null;
  }
}

/* ---- device-local store (kids: never saved; true deletion) ---- */

export function loadDocuments(): ZaaraDocument[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DOCUMENTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as ZaaraDocument[]) : [];
    return Array.isArray(parsed) ? parsed.filter((d) => d && d.id && d.markdown) : [];
  } catch {
    return [];
  }
}

export function saveDocument(doc: ZaaraDocument, opts: { kids?: boolean } = {}): boolean {
  if (opts.kids || typeof window === "undefined") return false;
  try {
    const list = [doc, ...loadDocuments().filter((d) => d.id !== doc.id)].slice(0, MAX_DOCUMENTS);
    window.localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function clearDocuments(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DOCUMENTS_KEY);
  } catch {
    // best-effort
  }
}

export function scrubDocuments(needle: string): number {
  const clean = needle.trim().toLowerCase();
  if (!clean || typeof window === "undefined") return 0;
  const before = loadDocuments();
  const after = before.filter((d) => !`${d.title} ${d.markdown}`.toLowerCase().includes(clean));
  if (after.length !== before.length) {
    try {
      if (after.length === 0) window.localStorage.removeItem(DOCUMENTS_KEY);
      else window.localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(after));
    } catch {
      // best-effort
    }
  }
  return before.length - after.length;
}

/* ---- chat commands (Hindi / English) ---- */

export type DocumentCommand =
  | { kind: "create"; docKind: DocumentKind; title: string; body?: string }
  | { kind: "from-chat" }
  | { kind: "download-last"; format: "md" | "txt" }
  | { kind: "list" }
  | { kind: "delete-all" };

const KIND_WORDS: [RegExp, DocumentKind][] = [
  [/\b(report|prativedan)\b/, "report"],
  [/\b(letter|patra|chiththi|chithi)\b/, "letter"],
  [/\b(application|aavedan|arzi)\b/, "application"],
  [/\b(notes?|document|doc|file)\b/, "notes"],
];

export function detectDocumentCommand(text: string): DocumentCommand | null {
  const t = text.toLowerCase().trim();
  if (/(document|doc|notes).*(delete|hatao|mitao|clear)/.test(t)) return { kind: "delete-all" };
  if (/(is chat|chat ke|chat ka).*(notes|document|doc).*(banao|banana|bana do)|notes from (this )?chat|chat notes banao/.test(t))
    return { kind: "from-chat" };
  if (/document.*(download|bhejo)|download.*document|last document/.test(t))
    return { kind: "download-last", format: /\.txt|txt me/.test(t) ? "txt" : "md" };
  if (/mere document|my documents|document list/.test(t)) return { kind: "list" };
  // "report banao: <title/body>" / "make a letter about X" / "notes banao X par"
  const create = t.match(
    /(?:^|\b)(report|letter|patra|notes?|document|application|aavedan)\s+(?:banao|banana|bana do|likho|likh do|taiyaar karo|create|make|write)\b[:\s-]*(.*)$/,
  ) ?? t.match(/\b(?:make|create|write)\s+(?:a\s+)?(report|letter|notes?|document|application)\b(?:\s+(?:about|on|for))?[:\s-]*(.*)$/);
  if (!create) return null;
  const word = create[1];
  const docKind = KIND_WORDS.find(([re]) => re.test(word))?.[1] ?? "notes";
  const rest = (create[2] ?? "").trim();
  // Long rest = user's own body; short rest = title/topic.
  if (rest.length > 160) return { kind: "create", docKind, title: rest.slice(0, 60), body: text.slice(text.toLowerCase().indexOf(rest.slice(0, 20))) };
  return { kind: "create", docKind, title: rest || DOCUMENT_TEMPLATES[docKind].labelEn };
}

export function documentReply(doc: ZaaraDocument, locale: "hi" | "en", downloaded: string | null): string {
  const head =
    locale === "hi"
      ? `Document taiyaar hai — "${doc.title}"${downloaded ? `, file download ho gayi (${downloaded})` : ""}. Neeche poora document hai, copy button se copy bhi kar sakte ho. "document download karo" kahne par phir download hoga.`
      : `Your document is ready — "${doc.title}"${downloaded ? `, downloaded as ${downloaded}` : ""}. The full document is below; the copy button copies it too. Say "download document" to download again.`;
  return `${head}\n\n\`\`\`markdown\n${doc.markdown}\n\`\`\``;
}

export const DOCUMENTS_GUIDANCE_EN = `Documents (Phase 21): Zaara makes report/letter/notes/application documents in chat as markdown with Sanni Thakur credit, downloadable .md/.txt and copyable, kept on the device (kids: made, never saved). Missing facts stay honest [placeholder] — never invent report facts. Commands: "report banao: topic", "letter likho", "is chat ke notes banao", "document download karo".`;
export const DOCUMENTS_GUIDANCE_HI = `Document (Phase 21): Zaara chat me report/letter/notes/application markdown me banati hai, Sanni Thakur credit ke saath, .md/.txt download aur copy ho sakta hai, device par rehta hai (kids: banta hai, save nahi hota). Tathya na ho to imaandaar [placeholder] rahe — report me andaze ke tathya kabhi mat bharo. Commands: "report banao: topic", "letter likho", "is chat ke notes banao", "document download karo".`;
