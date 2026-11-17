import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { isKind, parseCalc, parseDashboard, parseSteps, validate, VISUAL_KINDS, KIND_LABEL, type Kind } from "../types";
import { makeCalc, fmtOut } from "../calc";
import { promoteVisual } from "../store";
import { Diagram } from "./Diagram";
import { Flashcards, Quiz } from "./Study";
import { DashboardView } from "./Office";

const svgSrc = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(/xmlns=/.test(svg) ? svg : svg.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"'))}`;

/** A calm vertical timeline: every step is visible by its title and opens in place. No paging controls. */
export function StepsView({ content }: { content: string }) {
  const d = useMemo(() => parseSteps(content)!, [content]);
  const [open, setOpen] = useState(0);
  return (
    <ol className="timeline">
      {d.steps.map((s, k) => (
        <li key={k} className={"timeline-step" + (open === k ? " open" : "")}>
          <button type="button" className="timeline-head" aria-expanded={open === k} onClick={() => setOpen(open === k ? -1 : k)}>
            <span className="timeline-n" aria-hidden>{k + 1}</span>
            <span className="grow timeline-t serif">{s.title}</span>
            <ChevronDown size={16} strokeWidth={1.5} className="disclosure-chev" aria-hidden />
          </button>
          {open === k && <div className="timeline-body">
            {s.svg && <img className="step-img" alt={`Illustration: ${s.title}`} src={svgSrc(s.svg)} />}
            <p className="serif">{s.text}</p>
          </div>}
        </li>
      ))}
    </ol>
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

interface Props { id: string; kind: string; title: string; content: string; complete: boolean; onOpenArtifact: (id: string) => void }
/** A visual shown inside a reply. It is not a file: it lives in the message until you choose to open it as an artifact. */
export function VisualBlock({ id, kind, title, content, complete, onOpenArtifact }: Props) {
  const k = isKind(kind) && VISUAL_KINDS.includes(kind) ? kind : null, bad = k && complete ? validate(k, content) : null;
  const promote = async () => { if (!k) return; await promoteVisual(id, k, title, content); onOpenArtifact(id); };
  let body;
  if (!complete) body = <p className="muted v-wait">Drawing {k ? KIND_LABEL[k].toLowerCase() : "visual"}…</p>;
  else if (!k) body = <p className="muted">This reply included a visual of type "{kind}", which this app can't show.</p>;
  else if (bad) body = <div className="notice" role="alert"><div><strong>Couldn't draw this {KIND_LABEL[k].toLowerCase()}</strong><span className="muted">{bad}</span><details><summary className="muted" style={{ fontSize: 12, marginTop: 6 }}>Show what the AI sent</summary><pre className="code" style={{ maxHeight: 160 }}>{content}</pre></details></div></div>;
  else body = k === "chart" ? <DashboardView content={content} compact /> : k === "diagram" ? <Diagram content={content} />
    : k === "flashcards" ? <Flashcards key={content} content={content} /> : k === "quiz" ? <Quiz key={content} content={content} />
    : k === "steps" ? <StepsView content={content} /> : <CalcView content={content} />;
  return (
    <figure className="visual" aria-label={title}>
      <figcaption><span className="v-title">{title}</span></figcaption>
      <div className="v-body">{body}</div>
      {complete && k && !bad && <div className="v-actions"><button onClick={promote}>Open as artifact</button></div>}
    </figure>
  );
}
