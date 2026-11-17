export type Kind = "document" | "flashcards" | "quiz" | "diagram" | "html" | "spreadsheet" | "presentation" | "chart" | "steps" | "calculator" | "code";
export const KIND_LABEL: Record<Kind, string> = { document: "Document", flashcards: "Flashcards", quiz: "Quiz", diagram: "Diagram", html: "Interactive app", spreadsheet: "Spreadsheet", presentation: "Presentation", chart: "Chart", steps: "Step-by-step", calculator: "Calculator", code: "Code file" };
/** Visuals explain inside a reply. Files are things you keep or use elsewhere, and only files become artifacts on their own. */
export const VISUAL_KINDS: Kind[] = ["chart", "diagram", "steps", "flashcards", "quiz", "calculator"];
export const isKind = (s: string): s is Kind => s in KIND_LABEL;
export interface Card { q: string; a: string }
export interface Question { q: string; options: string[]; answer: number; why?: string }

export const unfence = (s: string) => s.trim().replace(/^```[\w-]*\n/, "").replace(/\n```$/, "").trim();

/** A reply is plain text with two kinds of block: <visual …>…</visual> (shown inline) and <artifact …>…</artifact> (a file). */
export type Block = { t: "artifact" | "visual"; idx: number; kind: string; title: string; content: string; complete: boolean };
export type Seg = { t: "text"; text: string } | Block;
export function splitArtifacts(text: string): Seg[] {
  const segs: Seg[] = []; let pos = 0, idx = 0;
  const open = /<(artifact|visual)\s+([^>]*)>/g;
  while (pos < text.length) {
    open.lastIndex = pos; const m = open.exec(text);
    if (!m) {
      const k = text.search(/<(artifact|visual)\b/);       // a tag still being streamed
      const at = k >= pos ? k : -1;
      if (at < 0) { segs.push({ t: "text", text: text.slice(pos) }); break; }
      if (at > pos) segs.push({ t: "text", text: text.slice(pos, at) });
      segs.push({ t: text.startsWith("<visual", at) ? "visual" : "artifact", idx: idx++, kind: "document", title: "…", content: "", complete: false }); break;
    }
    if (m.index > pos) segs.push({ t: "text", text: text.slice(pos, m.index) });
    const tag = m[1] as "artifact" | "visual", close = `</${tag}>`;
    const kind = /type="([^"]*)"/.exec(m[2])?.[1] ?? "document", title = /title="([^"]*)"/.exec(m[2])?.[1] ?? "Untitled";
    const start = m.index + m[0].length, end = text.indexOf(close, start);
    if (end < 0) { segs.push({ t: tag, idx: idx++, kind, title, content: unfence(text.slice(start)), complete: false }); break; }
    segs.push({ t: tag, idx: idx++, kind, title, content: unfence(text.slice(start, end)), complete: true });
    pos = end + close.length;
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
export type ChartType = "bar" | "line" | "area" | "radar" | "pie" | "doughnut";
export interface ChartSpec { type: ChartType; title: string; labels: string[]; series: { name: string; values: (number | null)[] }[]; unit?: string }
export type Basis = "source" | "estimate" | "sample";
const basisOf = (v: unknown): Basis | undefined => (v === "source" || v === "estimate" || v === "sample" ? v : undefined);
export interface Dashboard { basis?: Basis; title: string; kpis: { label: string; value: string; note?: string }[]; charts: ChartSpec[] }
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
const CHART_TYPES = ["bar", "line", "area", "radar", "pie", "doughnut"];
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
  return { basis: basisOf(j.basis), title: str(j.title), kpis, charts };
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

export interface Step { title: string; text: string; svg?: string }
export interface Steps { basis?: Basis; steps: Step[] }
export function parseSteps(content: string): Steps | null {
  const j = json(content) as { steps?: unknown; basis?: unknown } | unknown[] | null;
  const arr = Array.isArray(j) ? j : Array.isArray((j as { steps?: unknown })?.steps) ? (j as { steps: unknown[] }).steps : null;
  if (!arr) return null;
  const steps = arr.slice(0, 12).flatMap((x): Step[] => {
    const o = x as { title?: unknown; text?: unknown; svg?: unknown }; const svg = typeof o?.svg === "string" ? o.svg.trim() : "";
    return str(o?.title) && str(o?.text) ? [{ title: str(o.title), text: str(o.text), svg: /^<svg[\s>]/i.test(svg) && svg.length < 20000 && !/<script/i.test(svg) ? svg : undefined }] : [];
  });
  return steps.length >= 2 ? { basis: basisOf((j as { basis?: unknown })?.basis), steps } : null;
}
export interface CalcInput { id: string; label: string; min: number; max: number; step: number; value: number; unit?: string }
export interface CalcOutput { label: string; formula: string; prefix?: string; suffix?: string; decimals?: number }
export interface Calc { title: string; basis?: Basis; inputs: CalcInput[]; outputs: CalcOutput[] }
const ID = /^[A-Za-z_][A-Za-z0-9_]*$/, CELLISH = /^[A-Za-z]{1,3}\d+$/;
export function parseCalc(content: string): Calc | null {
  const j = json(content) as Record<string, unknown> | null; if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  const seen = new Set<string>();
  const inputs = (Array.isArray(j.inputs) ? j.inputs : []).slice(0, 8).flatMap((x): CalcInput[] => {
    const o = x as Record<string, unknown>, id = String(o?.id ?? ""), min = Number(o?.min), max = Number(o?.max);
    if (!ID.test(id) || CELLISH.test(id) || seen.has(id) || !Number.isFinite(min) || !Number.isFinite(max) || min >= max) return [];
    seen.add(id); const step = Number(o.step) > 0 ? Number(o.step) : (max - min) / 100, value = Number.isFinite(Number(o.value)) ? Math.min(max, Math.max(min, Number(o.value))) : min;
    return [{ id, label: str(o.label) || id, min, max, step, value, unit: str(o.unit) || undefined }];
  });
  const outputs = (Array.isArray(j.outputs) ? j.outputs : []).slice(0, 8).flatMap((x): CalcOutput[] => {
    const o = x as Record<string, unknown>, f = str(o?.formula); if (!f) return [];
    return [{ label: str(o.label) || "Result", formula: f.startsWith("=") ? f.slice(1) : f, prefix: str(o.prefix) || undefined, suffix: str(o.suffix) || undefined, decimals: Number.isInteger(o.decimals) ? Number(o.decimals) : undefined }];
  });
  return inputs.length && outputs.length ? { title: str(j.title), basis: basisOf(j.basis), inputs, outputs } : null;
}

/** Is this content usable for its kind? Returns a reason when it isn't. */
export function validate(kind: Kind, content: string): string | null {
  if (!content.trim()) return "It's empty.";
  if (kind === "flashcards" && !parseCards(content)) return "Flashcards need a list of cards, each with a question and an answer.";
  if (kind === "quiz" && !parseQuiz(content)) return "A quiz needs questions with at least two options and a valid correct answer.";
  if (kind === "spreadsheet" && !parseWorkbook(content)) return "A spreadsheet needs sheets, each with a name and rows of cells.";
  if (kind === "presentation" && !parseDeck(content)) return "A presentation needs a list of slides, each with a layout and a title.";
  if (kind === "steps" && !parseSteps(content)) return "A step-by-step needs at least two steps, each with a title and a short explanation.";
  if (kind === "calculator" && !parseCalc(content)) return "A calculator needs inputs with a valid range and outputs with formulas.";
  if (kind === "chart" && !parseDashboard(content)) return "A chart needs labels and at least one series of numbers.";
  return null;
}
