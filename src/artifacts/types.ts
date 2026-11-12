export type Kind = "document" | "flashcards" | "quiz" | "diagram" | "html" | "spreadsheet" | "presentation" | "chart";
export const KIND_LABEL: Record<Kind, string> = { document: "Document", flashcards: "Flashcards", quiz: "Quiz", diagram: "Diagram", html: "Interactive app", spreadsheet: "Spreadsheet", presentation: "Presentation", chart: "Chart" };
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
/* ---------- charts, spreadsheets, presentations ---------- */
export type ChartType = "bar" | "line" | "pie" | "doughnut";
export interface ChartSpec { type: ChartType; title: string; labels: string[]; series: { name: string; values: (number | null)[] }[]; unit?: string }
export interface Dashboard { title: string; kpis: { label: string; value: string; note?: string }[]; charts: ChartSpec[] }
export type Cell = string | number | boolean | null;
export interface SheetChart { type: ChartType; title: string; labels: string; series: { name: string; values: string }[] }
export interface Sheet { name: string; rows: Cell[][]; charts: SheetChart[] }
export interface Workbook { sheets: Sheet[] }
export type Layout = "title" | "section" | "bullets" | "two-column" | "stats" | "chart";
export const LAYOUTS: Layout[] = ["title", "section", "bullets", "two-column", "stats", "chart"];
export interface Slide { layout: Layout; title: string; subtitle?: string; bullets?: string[]; right?: string[]; stats?: { value: string; label: string }[]; chart?: ChartSpec; notes?: string }
export interface Deck { slides: Slide[] }

const num = (v: unknown): number | null | undefined => v === null ? null : typeof v === "number" && isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && isFinite(Number(v)) ? Number(v) : undefined;
const strs = (v: unknown) => (Array.isArray(v) ? v.map(x => String(x ?? "").trim()).filter(Boolean) : []);
const CHART_TYPES = ["bar", "line", "pie", "doughnut"];
export function parseChartSpec(x: unknown): ChartSpec | null {
  const o = x as Record<string, unknown> | null; if (!o || typeof o !== "object") return null;
  const labels = Array.isArray(o.labels) ? o.labels.map(l => String(l ?? "")) : [];
  const series = (Array.isArray(o.series) ? o.series : []).flatMap(s => {
    const vals = Array.isArray((s as { values?: unknown })?.values) ? ((s as { values: unknown[] }).values).map(num) : [];
    return vals.length && vals.every(v => v !== undefined) ? [{ name: str((s as { name?: unknown }).name) || "Series", values: vals as (number | null)[] }] : [];
  });
  if (!labels.length || !series.length) return null;
  return { type: CHART_TYPES.includes(o.type as string) ? (o.type as ChartType) : "bar", title: str(o.title), labels,
    series: series.map(s => ({ ...s, values: labels.map((_, i) => s.values[i] ?? null) })), unit: str(o.unit) || undefined };
}
export function parseDashboard(content: string): Dashboard | null {
  const j = json(content) as Record<string, unknown> | null; if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  const list = Array.isArray(j.charts) ? j.charts : j.labels ? [j] : [];
  const charts = list.flatMap(c => { const p = parseChartSpec(c); return p ? [p] : []; });
  if (!charts.length) return null;
  const kpis = (Array.isArray(j.kpis) ? j.kpis : []).flatMap(k => { const o = k as Record<string, unknown>; return str(o?.label) && String(o?.value ?? "") ? [{ label: str(o.label), value: String(o.value), note: str(o.note) || undefined }] : []; });
  return { title: str(j.title), kpis, charts };
}
const REF = /^[A-Za-z]{1,3}\d{1,4}(:[A-Za-z]{1,3}\d{1,4})?$/;
export function parseWorkbook(content: string): Workbook | null {
  const j = json(content) as { sheets?: unknown } | null; const arr = Array.isArray(j?.sheets) ? (j!.sheets as unknown[]) : null;
  if (!arr?.length || arr.length > 12) return null;
  const used = new Set<string>(); const sheets: Sheet[] = [];
  for (const [i, x] of arr.entries()) {
    const o = x as { name?: unknown; rows?: unknown; charts?: unknown };
    if (!Array.isArray(o?.rows) || o.rows.length > 1000 || o.rows.some(r => !Array.isArray(r) || r.length > 60)) return null;
    let name = String(o.name ?? `Sheet${i + 1}`).replace(/[\[\]:*?/\\]/g, " ").trim().slice(0, 31) || `Sheet${i + 1}`;
    while (used.has(name.toLowerCase())) name = `${name.slice(0, 28)} ${used.size + 1}`; used.add(name.toLowerCase());
    const rows = (o.rows as unknown[][]).map(r => r.map((c): Cell => (c === null || c === undefined ? null : typeof c === "number" || typeof c === "boolean" ? c : String(c))));
    const charts = (Array.isArray(o.charts) ? o.charts : []).flatMap(c => {
      const k = c as { type?: string; title?: unknown; labels?: unknown; series?: unknown[] };
      const series = (Array.isArray(k?.series) ? k.series : []).flatMap(s => REF.test(String((s as { values?: unknown })?.values ?? "")) ? [{ name: str((s as { name?: unknown }).name), values: String((s as { values: string }).values).toUpperCase() }] : []);
      return REF.test(String(k?.labels ?? "")) && series.length ? [{ type: CHART_TYPES.includes(k.type as string) ? (k.type as ChartType) : "bar", title: str(k.title), labels: String(k.labels).toUpperCase(), series }] : [];
    });
    sheets.push({ name, rows, charts });
  }
  return { sheets };
}
export function parseDeck(content: string): Deck | null {
  const j = json(content) as { slides?: unknown } | unknown[] | null; const arr = Array.isArray(j) ? j : Array.isArray((j as { slides?: unknown })?.slides) ? (j as { slides: unknown[] }).slides : null;
  if (!arr?.length) return null;
  const slides = arr.flatMap((x): Slide[] => {
    const o = x as Record<string, unknown>; if (!o || typeof o !== "object") return [];
    let layout = LAYOUTS.includes(o.layout as Layout) ? (o.layout as Layout) : "bullets";
    const chart = o.chart ? parseChartSpec(o.chart) ?? undefined : undefined; if (layout === "chart" && !chart) layout = "bullets";
    const stats = (Array.isArray(o.stats) ? o.stats : []).flatMap(s => { const t = s as { value?: unknown; label?: unknown }; return String(t?.value ?? "") ? [{ value: String(t.value), label: str(t.label) }] : []; }).slice(0, 4);
    return [{ layout, title: str(o.title) || "Untitled", subtitle: str(o.subtitle) || undefined, bullets: strs(o.bullets), right: strs(o.right), stats, chart, notes: str(o.notes) || undefined }];
  });
  return slides.length ? { slides } : null;
}

/** Is this content usable for its kind? Returns a reason when it isn't. */
export function validate(kind: Kind, content: string): string | null {
  if (!content.trim()) return "It's empty.";
  if (kind === "flashcards" && !parseCards(content)) return "Flashcards need a list of cards, each with a question and an answer.";
  if (kind === "quiz" && !parseQuiz(content)) return "A quiz needs questions with at least two options and a valid correct answer.";
  if (kind === "spreadsheet" && !parseWorkbook(content)) return "A spreadsheet needs sheets, each with a name and rows of cells.";
  if (kind === "presentation" && !parseDeck(content)) return "A presentation needs a list of slides, each with a layout and a title.";
  if (kind === "chart" && !parseDashboard(content)) return "A chart needs labels and at least one series of numbers.";
  return null;
}
