import { useMemo, useState } from "react";
import { db } from "../../data/db";
import { isKind, parseCalc, parseDashboard, parseSteps, validate, VISUAL_KINDS, KIND_LABEL, type Basis, type Kind } from "../types";
import { makeCalc, fmtOut } from "../calc";
import { chartPng } from "../charts";
import { saveFile, safeName } from "../export";
import { promoteVisual } from "../store";
import { Diagram, mermaidSvg } from "./Diagram";
import { Flashcards, Quiz } from "./Study";
import { DashboardView } from "./Office";

const svgSrc = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(/xmlns=/.test(svg) ? svg : svg.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"'))}`;

export function StepsView({ content }: { content: string }) {
  const d = useMemo(() => parseSteps(content)!, [content]), [i, setI] = useState(0);
  const last = d.steps.length - 1, s = d.steps[Math.min(i, last)];
  return (
    <div className="steps">
      <div className="step-tabs" role="tablist" aria-label="Steps">{d.steps.map((x, k) => <button key={k} role="tab" aria-selected={k === i} aria-label={`Step ${k + 1}: ${x.title}`} onClick={() => setI(k)}>{k + 1}</button>)}</div>
      <div className="step-body" role="tabpanel">
        {s.svg && <img className="step-img" alt={`Illustration: ${s.title}`} src={svgSrc(s.svg)} />}
        <h3 className="serif step-title">{s.title}</h3><p className="serif">{s.text}</p>
      </div>
      <div className="row-gap"><button className="btn" style={{ height: 36 }} disabled={i === 0} onClick={() => setI(i - 1)}>Back</button><button className="btn" style={{ height: 36 }} disabled={i === last} onClick={() => setI(i + 1)}>Next</button></div>
    </div>
  );
}

export function CalcView({ content }: { content: string }) {
  const c = useMemo(() => parseCalc(content)!, [content]), run = useMemo(() => makeCalc(c), [c]);
  const [v, setV] = useState<Record<string, number>>(() => Object.fromEntries(c.inputs.map(i => [i.id, i.value])));
  const out = run(v);
  return (
    <div className="calc">
      {c.inputs.map(i => (
        <label key={i.id} className="calc-in"><span className="row-gap" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}><span>{i.label}</span><output>{v[i.id].toLocaleString()}{i.unit ? ` ${i.unit}` : ""}</output></span>
          <input type="range" className="range" min={i.min} max={i.max} step={i.step} value={v[i.id]} aria-label={i.label} onChange={e => setV({ ...v, [i.id]: Number(e.target.value) })} /></label>))}
      <div className="kpis">{c.outputs.map((o, k) => <div key={k} className="kpi"><span className="eyebrow">{o.label}</span><span className="kpi-v" role="status" aria-label={o.label}>{fmtOut(out[k], o)}</span></div>)}</div>
    </div>
  );
}

const BASIS: Record<Basis, { text: string; cls: string }> = {
  source: { text: "From your sources", cls: "basis-source" }, estimate: { text: "AI estimate", cls: "basis-estimate" }, sample: { text: "Sample data", cls: "basis-sample" } };
function basisOf(kind: Kind, content: string): Basis | undefined {
  try { return kind === "chart" ? parseDashboard(content)?.basis : kind === "steps" ? parseSteps(content)?.basis : kind === "calculator" ? parseCalc(content)?.basis : undefined; } catch { return undefined; }
}

interface Props { id: string; kind: string; title: string; content: string; complete: boolean; onOpenArtifact: (id: string) => void }
/** A visual shown inside a reply. It is not a file: it lives in the message until you choose to open it as an artifact. */
export function VisualBlock({ id, kind, title, content, complete, onOpenArtifact }: Props) {
  const k = isKind(kind) && VISUAL_KINDS.includes(kind) ? kind : null, bad = k && complete ? validate(k, content) : null;
  const [err, setErr] = useState(""), basis = k && complete && !bad ? basisOf(k, content) : undefined;
  const promote = async () => { if (!k) return; await promoteVisual(id, k, title, content); onOpenArtifact(id); };
  const saveImage = async () => {
    try {
      if (k === "chart") await saveFile(`${safeName(title)}.png`, await chartPng(parseDashboard(content)!.charts[0]));
      else if (k === "diagram") await saveFile(`${safeName(title)}.svg`, new Blob([await mermaidSvg(content)], { type: "image/svg+xml" }));
    } catch (e) { setErr(`Couldn't save the image: ${(e as Error).message}`); }
  };
  let body;
  if (!complete) body = <p className="muted v-wait">Drawing {k ? KIND_LABEL[k].toLowerCase() : "visual"}…</p>;
  else if (!k) body = <p className="muted">This reply included a visual of type "{kind}", which this app can't show.</p>;
  else if (bad) body = <div className="notice" role="alert"><div><strong>Couldn't draw this {KIND_LABEL[k].toLowerCase()}</strong><span className="muted">{bad}</span><details><summary className="muted" style={{ fontSize: 12, marginTop: 6 }}>Show what the AI sent</summary><pre className="code" style={{ maxHeight: 160 }}>{content}</pre></details></div></div>;
  else body = k === "chart" ? <DashboardView content={content} compact /> : k === "diagram" ? <Diagram content={content} />
    : k === "flashcards" ? <Flashcards key={content} content={content} /> : k === "quiz" ? <Quiz key={content} content={content} />
    : k === "steps" ? <StepsView content={content} /> : <CalcView content={content} />;
  return (
    <figure className="visual" aria-label={title}>
      <figcaption><span className="v-title">{title}</span>{(complete && !bad && k) && <span className={`basis ${basis ? BASIS[basis].cls : "basis-none"}`}>{basis ? BASIS[basis].text : k === "chart" || k === "steps" || k === "calculator" ? "Basis not stated" : ""}</span>}</figcaption>
      <div className="v-body">{body}</div>
      {complete && k && !bad && <div className="v-actions">
        <button onClick={promote}>Open as artifact</button>{(k === "chart" || k === "diagram") && <button onClick={saveImage}>Save as image</button>}
        {err && <span role="alert" style={{ color: "var(--danger)", fontSize: 12 }}>{err}</span>}</div>}
    </figure>
  );
}
export const _db = db; // keeps the db import tree-shake safe for promoteVisual's side effects
