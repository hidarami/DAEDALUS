import { useMemo, useState } from "react";
import { parseCards, parseQuiz, type Card } from "../types";

export function Flashcards({ content }: { content: string }) {
  const all = useMemo(() => parseCards(content) ?? [], [content]);
  const [deck, setDeck] = useState<Card[]>(all), [i, setI] = useState(0), [flip, setFlip] = useState(false), [missed, setMissed] = useState<Card[]>([]), [got, setGot] = useState(0);
  const restart = (d: Card[]) => { setDeck(d); setI(0); setFlip(false); setMissed([]); setGot(0); };
  const next = (know: boolean) => { if (know) setGot(g => g + 1); else setMissed(m => [...m, deck[i]]); setFlip(false); setI(x => x + 1); };
  if (i >= deck.length) return (
    <div className="study-done"><h2 className="h2">Round complete</h2><p className="serif muted">You knew {got} of {deck.length}.</p>
      {missed.length > 0 && <button className="btn primary" onClick={() => restart(missed)}>Study {missed.length} missed</button>}
      <button className="btn" onClick={() => restart(all)}>Start over</button></div>);
  return (
    <div className="study">
      <div className="study-progress"><span className="muted">Card {i + 1} of {deck.length}</span><div className="meter study-meter"><i style={{ width: `${deck.length ? (i / deck.length) * 100 : 0}%` }} /></div></div>
      <button className="flash" onClick={() => setFlip(f => !f)} aria-label={flip ? "Answer. Tap to see the question" : "Question. Tap to see the answer"}>
        <span className="eyebrow">{flip ? "Answer" : "Question"}</span><span className="serif flash-text">{flip ? deck[i].a : deck[i].q}</span>
      </button>
      {flip ? <div className="study-actions"><button className="btn" onClick={() => next(false)}>Again</button><button className="btn primary" onClick={() => next(true)}>Got it</button></div>
        : <p className="muted" style={{ textAlign: "center", fontSize: 13 }}>Tap the card to flip</p>}
    </div>
  );
}

export function Quiz({ content }: { content: string }) {
  const qs = useMemo(() => parseQuiz(content) ?? [], [content]);
  const [i, setI] = useState(0), [pick, setPick] = useState<number | null>(null), [wrong, setWrong] = useState<number[]>([]);
  const restart = () => { setI(0); setPick(null); setWrong([]); };
  if (i >= qs.length) return (
    <div className="study-done"><h2 className="h2">{qs.length - wrong.length} of {qs.length} correct</h2>
      {wrong.length > 0 && <div className="list" style={{ textAlign: "left" }}>{wrong.map(k => <div key={k} className="card-row" style={{ display: "block" }}><b>{qs[k].q}</b><small>Answer: {qs[k].options[qs[k].answer]}{qs[k].why ? ` · ${qs[k].why}` : ""}</small></div>)}</div>}
      <button className="btn primary" onClick={restart}>Try again</button></div>);
  const q = qs[i];
  return (
    <div className="study">
      <div className="study-progress"><span className="muted">Question {i + 1} of {qs.length}</span><div className="meter study-meter"><i style={{ width: `${qs.length ? (i / qs.length) * 100 : 0}%` }} /></div></div>
      <h2 className="h2" style={{ fontSize: 20 }}>{q.q}</h2>
      <div role="radiogroup" aria-label="Answers">
        {q.options.map((o, k) => {
          const state = pick === null ? "" : k === q.answer ? "right" : k === pick ? "wrong" : "dim";
          return <button key={k} role="radio" aria-checked={pick === k} className={`opt ${state}`} disabled={pick !== null}
            onClick={() => { setPick(k); if (k !== q.answer) setWrong(w => [...w, i]); }}>{o}</button>;
        })}
      </div>
      {pick !== null && <>
        <p className="serif" role="status">{pick === q.answer ? "Correct." : `Not quite. The answer is ${q.options[q.answer]}.`} {q.why}</p>
        <button className="btn primary" onClick={() => { setI(i + 1); setPick(null); }}>{i + 1 < qs.length ? "Next" : "See results"}</button></>}
    </div>
  );
}
