import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { LAYOUTS, parseCards, parseDashboard, parseDeck, parseQuiz, parseWorkbook, type Card, type Cell, type ChartSpec, type ChartType, type Dashboard, type Kind, type Layout, type Question, type Sheet, type SheetChart, type Slide, type Workbook } from "./types";

function Cards({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [cards, setCards] = useState<Card[]>(() => parseCards(value) ?? [{ q: "", a: "" }]);
  const set = (c: Card[]) => { setCards(c); onChange(JSON.stringify({ cards: c }, null, 2)); };
  return (
    <div className="list">
      {cards.map((c, i) => (
        <div key={i} className="card-row" style={{ display: "block" }}>
          <textarea className="field" rows={2} value={c.q} aria-label={`Card ${i + 1} question`} placeholder="Question" onChange={e => set(cards.map((x, k) => (k === i ? { ...x, q: e.target.value } : x)))} />
          <textarea className="field" rows={2} value={c.a} aria-label={`Card ${i + 1} answer`} placeholder="Answer" onChange={e => set(cards.map((x, k) => (k === i ? { ...x, a: e.target.value } : x)))} />
          <button className="btn" style={{ height: 36, marginTop: 8 }} aria-label={`Delete card ${i + 1}`} onClick={() => set(cards.filter((_, k) => k !== i))}><Trash2 size={16} aria-hidden />Delete card</button>
        </div>))}
      <button className="btn" onClick={() => set([...cards, { q: "", a: "" }])}><Plus size={18} aria-hidden />Add card</button>
    </div>
  );
}

function QuizEd({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [qs, setQs] = useState<Question[]>(() => parseQuiz(value) ?? [{ q: "", options: ["", ""], answer: 0 }]);
  const set = (q: Question[]) => { setQs(q); onChange(JSON.stringify({ questions: q }, null, 2)); };
  const patch = (i: number, p: Partial<Question>) => set(qs.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (
    <div className="list">
      {qs.map((q, i) => (
        <div key={i} className="card-row" style={{ display: "block" }}>
          <textarea className="field" rows={2} value={q.q} aria-label={`Question ${i + 1}`} placeholder="Question" onChange={e => patch(i, { q: e.target.value })} />
          {q.options.map((o, k) => (
            <label key={k} className="row" style={{ padding: 0, gap: 8 }}>
              <input type="radio" name={`ans${i}`} checked={q.answer === k} aria-label={`Option ${k + 1} is correct`} onChange={() => patch(i, { answer: k })} style={{ accentColor: "var(--accent)" }} />
              <input className="field" style={{ margin: "4px 0" }} value={o} aria-label={`Question ${i + 1} option ${k + 1}`} onChange={e => patch(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} />
            </label>))}
          <input className="field" value={q.why ?? ""} placeholder="Why it's correct (optional)" aria-label={`Question ${i + 1} explanation`} onChange={e => patch(i, { why: e.target.value })} />
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            <button className="btn" style={{ height: 36 }} disabled={q.options.length >= 6} onClick={() => patch(i, { options: [...q.options, ""] })}>Add option</button>
            <button className="btn" style={{ height: 36 }} disabled={q.options.length <= 2} onClick={() => patch(i, { options: q.options.slice(0, -1), answer: Math.min(q.answer, q.options.length - 2) })}>Remove last option</button>
            <button className="btn" style={{ height: 36 }} onClick={() => set(qs.filter((_, k) => k !== i))}><Trash2 size={16} aria-hidden />Delete</button>
          </div>
        </div>))}
      <button className="btn" onClick={() => set([...qs, { q: "", options: ["", ""], answer: 0 }])}><Plus size={18} aria-hidden />Add question</button>
    </div>
  );
}

/* ---------- shared pieces ---------- */
function ListInput({ value, numeric, onCommit, label }: { value: (string | number | null)[]; numeric?: boolean; onCommit: (v: any[]) => void; label: string }) {
  const [text, setText] = useState(value.map(v => v ?? "").join(", ")), [bad, setBad] = useState(false);
  const commit = () => {
    const parts = text.split(",").map(x => x.trim()).filter(x => x !== ""), items = numeric ? parts.map(Number) : parts;
    if (numeric && items.some(n => !Number.isFinite(n))) return setBad(true);
    setBad(false); onCommit(items); setText(items.join(", "));
  };
  return <><input className="field sm" value={text} aria-label={label} aria-invalid={bad} onChange={e => setText(e.target.value)} onBlur={commit} />{bad && <small style={{ color: "var(--danger)" }}>Numbers only, separated by commas.</small>}</>;
}
function LinesInput({ value, onCommit, label }: { value: string[]; onCommit: (v: string[]) => void; label: string }) {
  const [text, setText] = useState(value.join("\n"));
  return <textarea className="field sm" rows={Math.max(2, value.length)} value={text} aria-label={label} onChange={e => setText(e.target.value)} onBlur={() => onCommit(text.split("\n").map(x => x.trim()).filter(Boolean))} />;
}
const TYPES: ChartType[] = ["bar", "line", "pie", "doughnut"];
function ChartFields({ spec, onChange }: { spec: ChartSpec; onChange: (c: ChartSpec) => void }) {
  const fit = (labels: string[]) => ({ labels, series: spec.series.map(s => ({ ...s, values: labels.map((_, i) => s.values[i] ?? null) })) });
  return (
    <div>
      <div className="row-gap"><select className="sel-s" value={spec.type} aria-label="Chart type" onChange={e => onChange({ ...spec, type: e.target.value as ChartType })}>{TYPES.map(t => <option key={t}>{t}</option>)}</select>
        <input className="field sm" style={{ flex: 1, margin: 0 }} placeholder="Chart title" aria-label="Chart title" value={spec.title} onChange={e => onChange({ ...spec, title: e.target.value })} /></div>
      <p className="eyebrow" style={{ marginTop: 8 }}>Labels, separated by commas</p>
      <ListInput value={spec.labels} label="Chart labels" onCommit={l => onChange({ ...spec, ...fit(l) })} />
      {spec.series.map((s, i) => (
        <div key={i} className="card-row" style={{ display: "block", marginTop: 8 }}>
          <input className="field sm" value={s.name} aria-label={`Series ${i + 1} name`} placeholder="Series name" onChange={e => onChange({ ...spec, series: spec.series.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} />
          <ListInput numeric value={s.values} label={`Series ${i + 1} values`} onCommit={v => onChange({ ...spec, series: spec.series.map((x, k) => (k === i ? { ...x, values: spec.labels.map((_, j) => v[j] ?? null) } : x)) })} />
          <button className="btn" style={{ height: 32, marginTop: 4 }} disabled={spec.series.length < 2} onClick={() => onChange({ ...spec, series: spec.series.filter((_, k) => k !== i) })}>Remove series</button>
        </div>))}
      <button className="btn" style={{ height: 36, marginTop: 8 }} onClick={() => onChange({ ...spec, series: [...spec.series, { name: `Series ${spec.series.length + 1}`, values: spec.labels.map(() => null) }] })}>Add series</button>
    </div>
  );
}
const newChart = (): ChartSpec => ({ type: "bar", title: "", labels: ["A", "B", "C"], series: [{ name: "Series 1", values: [1, 2, 3] }] });

/* ---------- spreadsheet ---------- */
const toCell = (t: string): Cell => (t === "" ? null : t.startsWith("=") ? t : /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : t);
const REF_OK = /^[A-Za-z]{1,3}\d{1,4}(:[A-Za-z]{1,3}\d{1,4})?$/;
function SheetEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [wb, setWb] = useState<Workbook>(() => parseWorkbook(value)!), [si, setSi] = useState(0);
  const push = (w: Workbook) => { setWb(w); onChange(JSON.stringify(w)); };
  const sh = wb.sheets[si], patch = (p: Partial<Sheet>) => push({ sheets: wb.sheets.map((s, i) => (i === si ? { ...s, ...p } : s)) });
  const width = Math.max(1, ...sh.rows.map(r => r.length));
  const setCell = (r: number, c: number, t: string) => { const rows = sh.rows.map(x => [...x]); while (rows.length <= r) rows.push([]); while (rows[r].length <= c) rows[r].push(null); rows[r][c] = toCell(t); patch({ rows }); };
  const setChart = (k: number, c: SheetChart) => patch({ charts: sh.charts.map((x, i) => (i === k ? c : x)) });
  return (
    <div>
      <div className="chips" style={{ marginBottom: 8 }}>{wb.sheets.map((s, i) => <button key={i} className="chip" aria-pressed={i === si} onClick={() => setSi(i)}>{s.name}</button>)}
        <button className="chip" onClick={() => { push({ sheets: [...wb.sheets, { name: `Sheet${wb.sheets.length + 1}`, rows: [[null]], charts: [] }] }); setSi(wb.sheets.length); }}>+ Sheet</button></div>
      <input className="field sm" aria-label="Sheet name" value={sh.name} onChange={e => patch({ name: e.target.value.replace(/[\[\]:*?/\\]/g, "").slice(0, 31) })} />
      <p className="muted" style={{ fontSize: 12 }}>Type a value, or a formula starting with =, such as =SUM(B2:B5).</p>
      <div className="grid-wrap"><table className="xlgrid"><thead><tr><th />{Array.from({ length: width }, (_, c) => <th key={c}>{String.fromCharCode(65 + (c % 26))}{c >= 26 ? Math.floor(c / 26) : ""}</th>)}</tr></thead>
        <tbody>{sh.rows.map((row, r) => <tr key={r}><th>{r + 1}</th>{Array.from({ length: width }, (_, c) => (
          <td key={c} style={{ padding: 0 }}><input className="cell-in" aria-label={`Cell ${String.fromCharCode(65 + (c % 26))}${r + 1}`} value={String(row[c] ?? "")} onChange={e => setCell(r, c, e.target.value)} /></td>))}</tr>)}</tbody></table></div>
      <div className="row-gap" style={{ marginTop: 8 }}>
        <button className="btn" style={{ height: 36 }} onClick={() => patch({ rows: [...sh.rows, []] })}>Add row</button>
        <button className="btn" style={{ height: 36 }} onClick={() => patch({ rows: sh.rows.map(r => { const n = [...r]; while (n.length < width + 1) n.push(null); return n; }) })}>Add column</button>
        <button className="btn" style={{ height: 36 }} disabled={sh.rows.length < 2} onClick={() => patch({ rows: sh.rows.slice(0, -1) })}>Remove last row</button>
        <button className="btn" style={{ height: 36 }} disabled={width < 2} onClick={() => patch({ rows: sh.rows.map(r => r.slice(0, width - 1)) })}>Remove last column</button>
        <button className="btn" style={{ height: 36 }} disabled={wb.sheets.length < 2} onClick={() => { push({ sheets: wb.sheets.filter((_, i) => i !== si) }); setSi(0); }}>Delete sheet</button></div>
      <h3 className="eyebrow" style={{ margin: "16px 0 8px" }}>Charts on this sheet</h3>
      {sh.charts.map((c, k) => (
        <div key={k} className="card-row" style={{ display: "block", marginBottom: 8 }}>
          <div className="row-gap"><select className="sel-s" aria-label="Chart type" value={c.type} onChange={e => setChart(k, { ...c, type: e.target.value as ChartType })}>{TYPES.map(t => <option key={t}>{t}</option>)}</select>
            <input className="field sm" style={{ flex: 1, margin: 0 }} aria-label="Chart title" placeholder="Title" value={c.title} onChange={e => setChart(k, { ...c, title: e.target.value })} /></div>
          <input className="field sm" aria-label="Labels range" aria-invalid={!REF_OK.test(c.labels)} placeholder="Labels range, e.g. A2:A6" value={c.labels} onChange={e => setChart(k, { ...c, labels: e.target.value.toUpperCase() })} />
          {c.series.map((s, j) => <div key={j} className="row-gap"><input className="field sm" style={{ flex: 1 }} aria-label={`Series ${j + 1} name`} placeholder="Name" value={s.name} onChange={e => setChart(k, { ...c, series: c.series.map((x, i) => (i === j ? { ...x, name: e.target.value } : x)) })} />
            <input className="field sm" style={{ flex: 1 }} aria-label={`Series ${j + 1} range`} aria-invalid={!REF_OK.test(s.values)} placeholder="Values, e.g. B2:B6" value={s.values} onChange={e => setChart(k, { ...c, series: c.series.map((x, i) => (i === j ? { ...x, values: e.target.value.toUpperCase() } : x)) })} /></div>)}
          <div className="row-gap" style={{ marginTop: 4 }}><button className="btn" style={{ height: 32 }} onClick={() => setChart(k, { ...c, series: [...c.series, { name: "", values: "B2:B6" }] })}>Add series</button>
            <button className="btn" style={{ height: 32 }} onClick={() => patch({ charts: sh.charts.filter((_, i) => i !== k) })}>Delete chart</button></div>
        </div>))}
      <button className="btn" style={{ height: 36 }} onClick={() => patch({ charts: [...sh.charts, { type: "bar", title: "", labels: "A2:A6", series: [{ name: "", values: "B2:B6" }] }] })}>Add chart</button>
    </div>
  );
}

/* ---------- presentation ---------- */
function DeckEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [slides, setSlides] = useState<Slide[]>(() => parseDeck(value)!.slides);
  const push = (s: Slide[]) => { setSlides(s); onChange(JSON.stringify({ slides: s })); };
  const upd = (i: number, p: Partial<Slide>) => push(slides.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= slides.length) return; const n = [...slides]; [n[i], n[j]] = [n[j], n[i]]; push(n); };
  return (
    <div className="list">
      {slides.map((s, i) => (
        <div key={i} className="card-row" style={{ display: "block" }}>
          <div className="row-gap" style={{ justifyContent: "space-between" }}><b>Slide {i + 1}</b>
            <span><button className="ib sm" aria-label={`Move slide ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button><button className="ib sm" aria-label={`Move slide ${i + 1} down`} disabled={i === slides.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button className="ib sm" aria-label={`Delete slide ${i + 1}`} disabled={slides.length < 2} onClick={() => push(slides.filter((_, k) => k !== i))}><Trash2 size={16} /></button></span></div>
          <select className="sel-s" aria-label={`Slide ${i + 1} layout`} value={s.layout} onChange={e => { const layout = e.target.value as Layout; upd(i, { layout, ...(layout === "chart" && !s.chart ? { chart: newChart() } : {}), ...(layout === "stats" && !s.stats?.length ? { stats: [{ value: "0", label: "" }] } : {}) }); }}>{LAYOUTS.map(l => <option key={l}>{l}</option>)}</select>
          <input className="field sm" aria-label={`Slide ${i + 1} title`} placeholder="Title" value={s.title} onChange={e => upd(i, { title: e.target.value })} />
          {s.layout === "title" && <input className="field sm" aria-label={`Slide ${i + 1} subtitle`} placeholder="Subtitle" value={s.subtitle ?? ""} onChange={e => upd(i, { subtitle: e.target.value })} />}
          {(s.layout === "bullets" || s.layout === "two-column") && <><p className="eyebrow">{s.layout === "bullets" ? "Bullets, one per line" : "Left column, one per line"}</p><LinesInput value={s.bullets ?? []} label={`Slide ${i + 1} bullets`} onCommit={bullets => upd(i, { bullets })} /></>}
          {s.layout === "two-column" && <><p className="eyebrow">Right column, one per line</p><LinesInput value={s.right ?? []} label={`Slide ${i + 1} right column`} onCommit={right => upd(i, { right })} /></>}
          {s.layout === "stats" && <>{(s.stats ?? []).map((x, k) => <div key={k} className="row-gap"><input className="field sm" style={{ width: 90 }} aria-label={`Stat ${k + 1} value`} placeholder="90%" value={x.value} onChange={e => upd(i, { stats: s.stats!.map((y, j) => (j === k ? { ...y, value: e.target.value } : y)) })} />
            <input className="field sm" style={{ flex: 1 }} aria-label={`Stat ${k + 1} label`} placeholder="What it means" value={x.label} onChange={e => upd(i, { stats: s.stats!.map((y, j) => (j === k ? { ...y, label: e.target.value } : y)) })} />
            <button className="ib sm" aria-label={`Remove stat ${k + 1}`} onClick={() => upd(i, { stats: s.stats!.filter((_, j) => j !== k) })}><Trash2 size={16} /></button></div>)}
            <button className="btn" style={{ height: 32 }} disabled={(s.stats?.length ?? 0) >= 4} onClick={() => upd(i, { stats: [...(s.stats ?? []), { value: "", label: "" }] })}>Add stat</button></>}
          {s.layout === "chart" && s.chart && <ChartFields spec={s.chart} onChange={chart => upd(i, { chart })} />}
          <p className="eyebrow" style={{ marginTop: 8 }}>Speaker notes</p>
          <textarea className="field sm" rows={2} aria-label={`Slide ${i + 1} notes`} value={s.notes ?? ""} onChange={e => upd(i, { notes: e.target.value })} />
        </div>))}
      <button className="btn" onClick={() => push([...slides, { layout: "bullets", title: "", bullets: [] }])}><Plus size={18} aria-hidden />Add slide</button>
    </div>
  );
}

/* ---------- chart / dashboard ---------- */
function DashEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [d, setD] = useState<Dashboard>(() => parseDashboard(value)!);
  const push = (n: Dashboard) => { setD(n); onChange(JSON.stringify(n)); };
  return (
    <div className="list">
      <input className="field sm" aria-label="Dashboard title" placeholder="Dashboard title" value={d.title} onChange={e => push({ ...d, title: e.target.value })} />
      <h3 className="eyebrow">Key numbers</h3>
      {d.kpis.map((k, i) => <div key={i} className="row-gap"><input className="field sm" style={{ flex: 1 }} aria-label={`Key number ${i + 1} label`} placeholder="Label" value={k.label} onChange={e => push({ ...d, kpis: d.kpis.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
        <input className="field sm" style={{ width: 90 }} aria-label={`Key number ${i + 1} value`} placeholder="Value" value={k.value} onChange={e => push({ ...d, kpis: d.kpis.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
        <button className="ib sm" aria-label={`Remove key number ${i + 1}`} onClick={() => push({ ...d, kpis: d.kpis.filter((_, j) => j !== i) })}><Trash2 size={16} /></button></div>)}
      <button className="btn" style={{ height: 36 }} onClick={() => push({ ...d, kpis: [...d.kpis, { label: "", value: "" }] })}>Add key number</button>
      <h3 className="eyebrow">Charts</h3>
      {d.charts.map((c, i) => <div key={i} className="card-row" style={{ display: "block" }}><ChartFields spec={c} onChange={n => push({ ...d, charts: d.charts.map((x, j) => (j === i ? n : x)) })} />
        <button className="btn" style={{ height: 32, marginTop: 8 }} disabled={d.charts.length < 2} onClick={() => push({ ...d, charts: d.charts.filter((_, j) => j !== i) })}><Trash2 size={16} aria-hidden />Delete chart</button></div>)}
      <button className="btn" onClick={() => push({ ...d, charts: [...d.charts, newChart()] })}><Plus size={18} aria-hidden />Add chart</button>
    </div>
  );
}

export function Editor({ kind, value, onChange }: { kind: Kind; value: string; onChange: (v: string) => void }) {
  if (kind === "flashcards" && parseCards(value)) return <Cards value={value} onChange={onChange} />;
  if (kind === "quiz" && parseQuiz(value)) return <QuizEd value={value} onChange={onChange} />;
  if (kind === "spreadsheet" && parseWorkbook(value)) return <SheetEditor value={value} onChange={onChange} />;
  if (kind === "presentation" && parseDeck(value)) return <DeckEditor value={value} onChange={onChange} />;
  if (kind === "chart" && parseDashboard(value)) return <DashEditor value={value} onChange={onChange} />;
  return <textarea className={`field ${kind === "document" ? "" : "mono"}`} style={{ minHeight: "55vh" }} value={value} spellCheck={kind === "document"} aria-label="Edit content" onChange={e => onChange(e.target.value)} />;
}
