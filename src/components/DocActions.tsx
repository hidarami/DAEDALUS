import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { toggleProjectDoc } from "../projects/store";
import { db, deleteDoc, type Doc } from "../data/db";

export function DocActions({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const projects = useLiveQuery(() => db.projects.toArray(), []) ?? [];
  const [title, setTitle] = useState(doc.title); const [confirm, setConfirm] = useState(false);
  const done = async () => { if (title.trim() && title.trim() !== doc.title) await db.docs.update(doc.id, { title: title.trim() }); onClose(); };
  return (
    <>
      <div className="scrim" style={{ zIndex: 22 }} onClick={done} />
      <section className="sheet" style={{ zIndex: 23 }} aria-label="Document options">
        <div className="grab" /><p className="eyebrow">Name</p>
        <div className="search" style={{ height: 44, margin: "8px 0 20px" }}><input value={title} onChange={e => setTitle(e.target.value)} aria-label="Document name" /></div>
        {projects.length > 0 && <><p className="eyebrow">Projects</p><div className="chips" style={{ margin: "8px 0 20px" }}>{projects.map(pr => <button key={pr.id} className="chip" aria-pressed={pr.docIds.includes(doc.id)} onClick={() => toggleProjectDoc(pr.id, doc.id)}>{pr.name}</button>)}</div></>}
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn primary" style={{ flex: 1 }} onClick={done}>Done</button>
          <button className="btn" style={{ color: "var(--danger)" }} onClick={async () => { if (!confirm) return setConfirm(true); await deleteDoc(doc.id); onClose(); }}>{confirm ? "Tap again to delete" : "Delete"}</button>
        </div>
      </section>
    </>
  );
}
