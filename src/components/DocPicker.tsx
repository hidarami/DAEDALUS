import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Check } from "lucide-react";
import { db, type Doc } from "../data/db";
import type { DocRef } from "../providers/chat";
import { tokensOf } from "../docs/context";

function usePickInfo(d: Doc) {
  return useLiveQuery(async () => {
    const ps = (await db.pages.where("docId").equals(d.id).toArray()).filter(p => p.status === "done");
    return { pages: ps.length, tokens: tokensOf(ps.reduce((n, p) => n + (p.text?.length ?? 0), 0)) };
  }, [d.id]) ?? { pages: 0, tokens: 0 };
}
function Row({ d, on, toggle }: { d: Doc; on: boolean; toggle: (r: DocRef, t: number) => void }) {
  const i = usePickInfo(d);
  return (
    <button className="card-row pick" role="checkbox" aria-checked={on} disabled={!i.pages} onClick={() => toggle({ id: d.id, title: d.title, pages: i.pages }, i.tokens)} style={{ width: "100%", textAlign: "left" }}>
      <span className="check" aria-hidden>{on && <Check size={14} />}</span>
      <span className="grow ellip"><span style={{ fontWeight: 500 }}>{d.title}</span><small>{i.pages ? `${i.pages} transcribed ${i.pages === 1 ? "page" : "pages"} · about ${i.tokens >= 1000 ? `${(i.tokens / 1000).toFixed(1)}k` : i.tokens} tokens` : "Nothing transcribed yet"}</small></span>
    </button>
  );
}

export function DocPicker({ chosen, onDone, onClose }: { chosen: DocRef[]; onDone: (d: DocRef[]) => void; onClose: () => void }) {
  const docs = useLiveQuery(() => db.docs.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const [sel, setSel] = useState<Record<string, { r: DocRef; t: number }>>(() => Object.fromEntries(chosen.map(r => [r.id, { r, t: 0 }])));
  const toggle = (r: DocRef, t: number) => setSel(s => { const n = { ...s }; if (n[r.id]) delete n[r.id]; else n[r.id] = { r, t }; return n; });
  const total = Object.values(sel).reduce((n, x) => n + x.t, 0);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <section className="sheet" aria-label="Attach documents">
        <div className="grab" /><p className="eyebrow" style={{ marginBottom: 8 }}>Attach documents</p>
        {docs.length === 0 ? <p className="muted">No documents yet. Add some in the Library.</p>
          : <div className="list">{docs.map(d => <Row key={d.id} d={d} on={!!sel[d.id]} toggle={toggle} />)}</div>}
        {total > 150000 && <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>That's a lot of text (about {Math.round(total / 1000)}k tokens). It costs more and some models can't take it.</p>}
        <button className="btn primary" style={{ width: "100%", marginTop: 16 }} onClick={() => onDone(Object.values(sel).map(x => x.r))}>{Object.keys(sel).length ? `Attach ${Object.keys(sel).length}` : "Done"}</button>
      </section>
    </>
  );
}
