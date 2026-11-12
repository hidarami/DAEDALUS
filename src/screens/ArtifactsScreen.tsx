import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Menu, MoreHorizontal } from "lucide-react";
import { db, type Artifact } from "../data/db";
import { KIND_LABEL } from "../artifacts/types";
import { KindIcon } from "../artifacts/icons";

export function ArtifactsScreen({ onMenu, onOpen }: { onMenu: () => void; onOpen: (id: string) => void }) {
  const items = useLiveQuery(() => db.artifacts.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const [more, setMore] = useState<Artifact | null>(null), [confirm, setConfirm] = useState(false);
  return (
    <>
      <header className="topbar"><button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button></header>
      <main className="scroll"><div className="empty" style={{ paddingTop: 8 }}>
        <h1 className="h1">Artifacts</h1>
        <p className="serif muted">{items.length ? "Everything the AI has made for you. Open one to study it, edit it, or ask for changes." : "Reviewers, flashcards, quizzes, diagrams and small apps appear here. Ask for one in a chat, or create one from a document in the Library."}</p>
        <div className="list">{items.map(a => (
          <div key={a.id} className="card-row">
            <button className="grow" style={{ display: "flex", gap: 12, alignItems: "center", textAlign: "left", minWidth: 0 }} onClick={() => onOpen(a.id)}>
              <span className="ico-s"><KindIcon kind={a.kind} /></span>
              <span className="grow ellip"><span style={{ fontWeight: 500 }}>{a.title}</span><small>{KIND_LABEL[a.kind]} · v{a.versions.length} · {new Date(a.updatedAt).toLocaleDateString([], { month: "short", day: "numeric" })}</small></span></button>
            <button className="ib sm" aria-label={`Options for ${a.title}`} onClick={() => { setMore(a); setConfirm(false); }}><MoreHorizontal size={16} strokeWidth={1.5} /></button>
          </div>))}</div>
      </div></main>
      {more && <><div className="scrim" style={{ zIndex: 22 }} onClick={() => setMore(null)} /><section className="sheet" style={{ zIndex: 23 }} aria-label="Artifact options"><div className="grab" />
        <p style={{ fontWeight: 500, marginBottom: 16 }}>{more.title}</p>
        <button className="btn" style={{ width: "100%", color: "var(--danger)" }} onClick={async () => { if (!confirm) return setConfirm(true); await db.artifacts.delete(more.id); setMore(null); }}>{confirm ? "Tap again to delete" : "Delete"}</button></section></>}
    </>
  );
}
