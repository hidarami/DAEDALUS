import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { parseCards, parseQuiz, type Card, type Kind, type Question } from "./types";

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

export function Editor({ kind, value, onChange }: { kind: Kind; value: string; onChange: (v: string) => void }) {
  if (kind === "flashcards" && parseCards(value)) return <Cards value={value} onChange={onChange} />;
  if (kind === "quiz" && parseQuiz(value)) return <QuizEd value={value} onChange={onChange} />;
  return <textarea className={`field ${kind === "document" ? "" : "mono"}`} style={{ minHeight: "55vh" }} value={value} spellCheck={kind === "document"} aria-label="Edit content" onChange={e => onChange(e.target.value)} />;
}
