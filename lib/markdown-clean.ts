/**
 * Galti-Free batch (2026-12-15) — clean markdown for Zaara replies.
 *
 * Root cause of raw "** / # / |" on screen: components/Message.tsx
 * only understood fenced code + inline `code`; every other markdown
 * marker the model wrote was shown literally. This module is a
 * small, dependency-free, pure parser (no HTML, no
 * dangerouslySetInnerHTML — the renderer turns tokens into React
 * text nodes). Code blocks pass through untouched. Stray/unmatched
 * markers are dropped instead of shown, so a half-streamed "**bold"
 * never flashes raw asterisks at the user.
 */

export type InlineToken =
  | { kind: "text"; text: string }
  | { kind: "bold"; text: string }
  | { kind: "italic"; text: string }
  | { kind: "bold-italic"; text: string }
  | { kind: "code"; text: string }
  | { kind: "strike"; text: string }
  | { kind: "link"; text: string; href: string };

export type MarkdownBlock =
  | { kind: "code"; lang: string; code: string }
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; headers: string[]; rows: string[][] }
  | { kind: "quote"; text: string }
  | { kind: "rule" };

const INLINE_RE =
  /(\*\*\*([^*\n]+)\*\*\*|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|_([^_\n]+)_|~~([^~\n]+)~~|`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\))/g;

/** Parse one line/paragraph into inline tokens; stray markers dropped. */
export function parseInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let last = 0;
  INLINE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  const pushText = (raw: string) => {
    // Drop unmatched emphasis markers and raw table pipes outside
    // real tables — the user should never see the scaffolding.
    const clean = raw
      .replace(/\*\*+/g, "")
      .replace(/(^|\s)\*(\s|$)/g, "$1$2")
      .replace(/\s\|\s/g, " · ");
    if (clean) tokens.push({ kind: "text", text: clean });
  };
  while ((m = INLINE_RE.exec(text)) !== null) {
    if (m.index > last) pushText(text.slice(last, m.index));
    if (m[2] !== undefined) tokens.push({ kind: "bold-italic", text: m[2] });
    else if (m[3] !== undefined || m[4] !== undefined)
      tokens.push({ kind: "bold", text: (m[3] ?? m[4]) as string });
    else if (m[5] !== undefined || m[6] !== undefined)
      tokens.push({ kind: "italic", text: (m[5] ?? m[6]) as string });
    else if (m[7] !== undefined) tokens.push({ kind: "strike", text: m[7] });
    else if (m[8] !== undefined) tokens.push({ kind: "code", text: m[8] });
    else if (m[9] !== undefined && m[10] !== undefined)
      tokens.push({ kind: "link", text: m[9], href: m[10] });
    last = m.index + m[0].length;
  }
  if (last < text.length) pushText(text.slice(last));
  return tokens;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

const TABLE_SEPARATOR_RE = /^\s*\|?[\s:|-]+\|[\s:|-]*$/;
const HEADING_RE = /^(#{1,6})\s+(.+)$/;
const UL_RE = /^\s*[-*•]\s+(.+)$/;
const OL_RE = /^\s*\d+[.)]\s+(.+)$/;
const QUOTE_RE = /^\s*>\s?(.*)$/;
const RULE_RE = /^\s*(-{3,}|\*{3,}|_{3,})\s*$/;

/** Parse a whole reply into renderable blocks. Code stays intact. */
export function parseMarkdownBlocks(text: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  // Fenced code first (unclosed fence = streaming tail, still code).
  const segments: { code: boolean; lang: string; body: string }[] = [];
  const fenceRe = /```(\w*)\n?([\s\S]*?)(?:```|$)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = fenceRe.exec(text)) !== null) {
    if (m.index > last) segments.push({ code: false, lang: "", body: text.slice(last, m.index) });
    segments.push({ code: true, lang: m[1] ?? "", body: (m[2] ?? "").replace(/\n$/, "") });
    last = m.index + m[0].length;
    if (last >= text.length) break;
  }
  if (last < text.length) segments.push({ code: false, lang: "", body: text.slice(last) });

  for (const seg of segments) {
    if (seg.code) {
      blocks.push({ kind: "code", lang: seg.lang, code: seg.body });
      continue;
    }
    const lines = seg.body.split("\n");
    let para: string[] = [];
    const flushPara = () => {
      const joined = para.join("\n").trim();
      if (joined) blocks.push({ kind: "paragraph", text: joined });
      para = [];
    };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) {
        flushPara();
        continue;
      }
      // Table: header row + separator row + body rows.
      if (
        trimmed.includes("|") &&
        i + 1 < lines.length &&
        TABLE_SEPARATOR_RE.test(lines[i + 1]) &&
        lines[i + 1].includes("-")
      ) {
        flushPara();
        const headers = splitTableRow(line);
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length && lines[i].trim().includes("|")) {
          const cells = splitTableRow(lines[i]);
          while (cells.length < headers.length) cells.push("");
          rows.push(cells.slice(0, headers.length));
          i++;
        }
        i--;
        blocks.push({ kind: "table", headers, rows });
        continue;
      }
      const heading = HEADING_RE.exec(trimmed);
      if (heading) {
        flushPara();
        blocks.push({ kind: "heading", level: heading[1].length, text: heading[2].trim() });
        continue;
      }
      if (RULE_RE.test(trimmed)) {
        flushPara();
        blocks.push({ kind: "rule" });
        continue;
      }
      const quote = QUOTE_RE.exec(line);
      if (quote) {
        flushPara();
        blocks.push({ kind: "quote", text: quote[1] });
        continue;
      }
      const ul = UL_RE.exec(line);
      const ol = ul ? null : OL_RE.exec(line);
      if (ul || ol) {
        flushPara();
        const ordered = Boolean(ol);
        const items = [((ul ?? ol) as RegExpExecArray)[1]];
        while (i + 1 < lines.length) {
          const next = ordered ? OL_RE.exec(lines[i + 1]) : UL_RE.exec(lines[i + 1]);
          if (!next) break;
          items.push(next[1]);
          i++;
        }
        blocks.push({ kind: "list", ordered, items });
        continue;
      }
      para.push(line);
    }
    flushPara();
  }
  return blocks;
}

/** Plain-text form (voice/share): markers gone, code kept verbatim. */
export function markdownToPlainText(text: string): string {
  return parseMarkdownBlocks(text)
    .map((b) => {
      switch (b.kind) {
        case "code":
          return b.code;
        case "heading":
        case "paragraph":
        case "quote":
          return parseInline(b.text).map((t) => t.text).join("");
        case "list":
          return b.items
            .map((item, i) => `${b.ordered ? `${i + 1}.` : "•"} ${parseInline(item).map((t) => t.text).join("")}`)
            .join("\n");
        case "table":
          return [b.headers, ...b.rows]
            .map((row) => row.map((c) => parseInline(c).map((t) => t.text).join("")).join(" · "))
            .join("\n");
        case "rule":
          return "";
      }
    })
    .filter(Boolean)
    .join("\n\n");
}
