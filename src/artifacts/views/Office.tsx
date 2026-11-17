import { useMemo, useState } from "react";
import { parseDashboard, parseDeck, parseWorkbook, type Slide } from "../types";
import { chartFromRanges, colName, computeWorkbook, fmtCell, isFormula } from "../sheet";
import { ChartCanvas } from "../charts";

export function SheetView({ content }: { content: string }) {
  const wb = useMemo(() => parseWorkbook(content)!, [content]), comp = useMemo(() => computeWorkbook(wb), [wb]);
  const [si, setSi] = useState(0), [sel, setSel] = useState<[number, number] | null>(null);
  const sheet = wb.sheets[Math.min(si, wb.sheets.length - 1)], vals = comp[Math.min(si, comp.length - 1)];
  const width = Math.max(1, ...sheet.rows.map(r => r.length)), head = sheet.rows.length > 1 && sheet.rows[0].every(v => typeof v === "string" && !isFormula(v));
  const raw = sel ? sheet.rows[sel[0]]?.[sel[1]] ?? null : null;
  return (
    <div>
      {wb.sheets.length > 1 && <div className="chips" style={{ marginBottom: 12 }} role="tablist">{wb.sheets.map((s, i) => <button key={i} role="tab" aria-selected={i === si} className="chip" aria-pressed={i === si} onClick={() => { setSi(i); setSel(null); }}>{s.name}</button>)}</div>}
      <p className="formula-bar" role="status">{sel ? <><b>{colName(sel[1])}{sel[0] + 1}</b> {raw === null ? "(empty)" : isFormula(raw) ? <code>{raw}</code> : String(raw)}</> : <span className="muted">Tap a cell to see its formula. Shaded cells are formulas.</span>}</p>
      <div className="grid-wrap"><table className="xlgrid"><thead><tr><th />{Array.from({ length: width }, (_, c) => <th key={c}>{colName(c)}</th>)}</tr></thead>
        <tbody>{sheet.rows.map((row, r) => <tr key={r}><th>{r + 1}</th>{Array.from({ length: width }, (_, c) => { const v = vals[r]?.[c] ?? null, f = isFormula(row[c] ?? null), err = typeof v === "string" && v.startsWith("#");
          return <td key={c} onClick={() => setSel([r, c])} className={[f ? "f" : "", typeof v === "number" ? "n" : "", err ? "err" : "", head && r === 0 ? "h" : "", sel?.[0] === r && sel?.[1] === c ? "sel" : ""].join(" ")}>{fmtCell(v)}</td>; })}</tr>)}</tbody></table></div>
      {sheet.charts.map((ch, k) => { const spec = chartFromRanges(comp, si, ch); return spec ? <section key={k} className="panel" style={{ marginTop: 12 }}><h3 className="chart-title">{ch.title}</h3><ChartCanvas spec={spec} /></section> : null; })}
    </div>
  );
}

function SlideCard({ s, n }: { s: Slide; n: number }) {
  const tone = s.layout === "title" ? "dark" : s.layout === "section" || s.layout === "stats" ? "tint" : "ivory";
  return (
    <section className={`slide ${tone}`} aria-label={`Slide ${n}: ${s.title}`}><div className="in">
      {s.layout === "title" && <><i className="bar" /><h3>{s.title}</h3>{s.subtitle && <p>{s.subtitle}</p>}</>}
      {s.layout === "section" && <h3 className="mid">{s.title}</h3>}
      {(s.layout === "bullets" || s.layout === "two-column") && <><h3>{s.title}</h3><div className={s.layout === "two-column" ? "cols" : ""}>
        <ul>{s.bullets?.map((b, i) => <li key={i}>{b}</li>)}</ul>{s.layout === "two-column" && <ul>{s.right?.map((b, i) => <li key={i}>{b}</li>)}</ul>}</div></>}
      {s.layout === "stats" && <><h3>{s.title}</h3><div className="stats">{s.stats?.map((x, i) => <div key={i}><b>{x.value}</b><span>{x.label}</span></div>)}</div></>}
      {s.layout === "chart" && s.chart && <><h3>{s.title}</h3><ChartCanvas spec={s.chart} fill /></>}
    </div></section>
  );
}
export function DeckView({ content }: { content: string }) {
  const deck = useMemo(() => parseDeck(content)!, [content]);
  return <div className="deck">{deck.slides.map((s, i) => <figure key={i}><figcaption className="eyebrow">Slide {i + 1}</figcaption><SlideCard s={s} n={i + 1} />{s.notes && <p className="muted notes"><b>Notes:</b> {s.notes}</p>}</figure>)}</div>;
}

export function DashboardView({ content, compact }: { content: string; compact?: boolean }) {
  const d = useMemo(() => parseDashboard(content)!, [content]);
  return (
    <div className={"dash" + (compact ? " compact" : "")}>
      {d.title && !compact && <h2 className="h2">{d.title}</h2>}
      {d.kpis.length > 0 && <div className="kpis">{d.kpis.map((k, i) => <div key={i} className="kpi"><span className="eyebrow">{k.label}</span><span className="kpi-v">{k.value}</span>{k.note && <small className="muted">{k.note}</small>}</div>)}</div>}
      {d.charts.length > 0 && <div className="dash-charts">{d.charts.map((c, i) => <section key={i} className={compact ? "chart-card" : "panel chart-card"}>{c.title && <h3 className="chart-title">{c.title}</h3>}<ChartCanvas spec={c} /></section>)}</div>}
    </div>
  );
}
