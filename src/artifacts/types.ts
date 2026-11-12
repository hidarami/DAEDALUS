export type Kind = "document" | "flashcards" | "quiz" | "diagram" | "html";
export const KIND_LABEL: Record<Kind, string> = { document: "Document", flashcards: "Flashcards", quiz: "Quiz", diagram: "Diagram", html: "Interactive app" };
export const isKind = (s: string): s is Kind => s in KIND_LABEL;
export interface Card { q: string; a: string }
export interface Question { q: string; options: string[]; answer: number; why?: string }

export const unfence = (s: string) => s.trim().replace(/^```[\w-]*\n/, "").replace(/\n```$/, "").trim();

/** A model reply is plain text with artifact blocks: <artifact type="…" title="…">…</artifact> */
export type Seg = { t: "text"; text: string } | { t: "artifact"; idx: number; kind: string; title: string; content: string; complete: boolean };
export function splitArtifacts(text: string): Seg[] {
  const segs: Seg[] = []; let pos = 0, idx = 0;
  const open = /<artifact\s+([^>]*)>/g, CLOSE = "</artifact>";
  while (pos < text.length) {
    open.lastIndex = pos; const m = open.exec(text);
    if (!m) {
      const k = text.indexOf("<artifact", pos);            // a tag still being streamed
      if (k < 0) { segs.push({ t: "text", text: text.slice(pos) }); break; }
      if (k > pos) segs.push({ t: "text", text: text.slice(pos, k) });
      segs.push({ t: "artifact", idx: idx++, kind: "document", title: "…", content: "", complete: false }); break;
    }
    if (m.index > pos) segs.push({ t: "text", text: text.slice(pos, m.index) });
    const kind = /type="([^"]*)"/.exec(m[1])?.[1] ?? "document", title = /title="([^"]*)"/.exec(m[1])?.[1] ?? "Untitled";
    const start = m.index + m[0].length, end = text.indexOf(CLOSE, start);
    if (end < 0) { segs.push({ t: "artifact", idx: idx++, kind, title, content: unfence(text.slice(start)), complete: false }); break; }
    segs.push({ t: "artifact", idx: idx++, kind, title, content: unfence(text.slice(start, end)), complete: true });
    pos = end + CLOSE.length;
  }
  return segs;
}
export const textOnly = (text: string) => splitArtifacts(text).flatMap(s => (s.t === "text" ? [s.text] : [])).join("").trim();

const json = (s: string): unknown => { try { return JSON.parse(unfence(s)); } catch { return null; } };
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
export function parseCards(content: string): Card[] | null {
  const j = json(content) as { cards?: unknown } | unknown[] | null;
  const arr = Array.isArray(j) ? j : Array.isArray((j as { cards?: unknown })?.cards) ? (j as { cards: unknown[] }).cards : null;
  if (!arr) return null;
  const cards = arr.map(c => ({ q: str((c as Card)?.q), a: str((c as Card)?.a) })).filter(c => c.q && c.a);
  return cards.length ? cards : null;
}
export function parseQuiz(content: string): Question[] | null {
  const j = json(content) as { questions?: unknown } | unknown[] | null;
  const arr = Array.isArray(j) ? j : Array.isArray((j as { questions?: unknown })?.questions) ? (j as { questions: unknown[] }).questions : null;
  if (!arr) return null;
  const qs = arr.flatMap(x => {
    const o = x as Question, options = Array.isArray(o?.options) ? o.options.map(str).filter(Boolean) : [];
    return str(o?.q) && options.length >= 2 && Number.isInteger(o.answer) && o.answer >= 0 && o.answer < options.length
      ? [{ q: str(o.q), options, answer: o.answer, why: str(o.why) || undefined }] : [];
  });
  return qs.length ? qs : null;
}
/** Is this content usable for its kind? Returns a reason when it isn't. */
export function validate(kind: Kind, content: string): string | null {
  if (!content.trim()) return "It's empty.";
  if (kind === "flashcards" && !parseCards(content)) return "Flashcards need a list of cards, each with a question and an answer.";
  if (kind === "quiz" && !parseQuiz(content)) return "A quiz needs questions with at least two options and a valid correct answer.";
  return null;
}
