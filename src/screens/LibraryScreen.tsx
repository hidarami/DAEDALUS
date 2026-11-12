import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Menu, Plus, FileText, MoreHorizontal } from "lucide-react";
import { db, type Doc } from "../data/db";
import { DocActions } from "../components/DocActions";

function DocRow({ doc, onOpen, onMore }: { doc: Doc; onOpen: (d: Doc, hasText: boolean) => void; onMore: () => void }) {
  const total = useLiveQuery(() => db.pages.where("docId").equals(doc.id).count(), [doc.id]) ?? 0;
  const done = useLiveQuery(() => db.pages.where("docId").equals(doc.id).filter(p => p.status === "done").count(), [doc.id]) ?? 0;
  const failed = useLiveQuery(() => db.pages.where("docId").equals(doc.id).filter(p => p.status === "failed").count(), [doc.id]) ?? 0;
  return (
    <div className="card-row">
      <button className="grow" style={{ display: "flex", gap: 12, alignItems: "center", textAlign: "left", minWidth: 0 }} onClick={() => onOpen(doc, done > 0)}>
        <FileText size={20} strokeWidth={1.5} aria-hidden style={{ flexShrink: 0 }} />
        <span className="grow ellip"><span style={{ fontWeight: 500 }}>{doc.title}</span>
          <small>{total} {total === 1 ? "page" : "pages"} · {done === total && total ? "all transcribed" : `${done} transcribed`}{failed ? ` · ${failed} failed` : ""}</small></span>
      </button>
      <button className="ib sm" aria-label={`Options for ${doc.title}`} onClick={onMore}><MoreHorizontal size={16} strokeWidth={1.5} /></button>
    </div>
  );
}

export function LibraryScreen({ onMenu, onNew, onOpen }: { onMenu: () => void; onNew: () => void; onOpen: (d: Doc, hasText: boolean) => void }) {
  const docs = useLiveQuery(() => db.docs.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const [more, setMore] = useState<Doc | null>(null);
  return (
    <>
      <header className="topbar"><button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button></header>
      <main className="scroll"><div className="empty" style={{ paddingTop: 8 }}>
        <h1 className="h1">Library</h1>
        <p className="serif muted">{docs.length ? "Your documents. Open one to read, search and bookmark." : "Photograph textbook pages or notes and they become searchable text you can read, quote and reuse."}</p>
        <button className="btn primary" onClick={onNew}><Plus size={18} aria-hidden />New document</button>
        {docs.length > 0 && <><h2 className="eyebrow">Documents</h2><div className="list">{docs.map(d => <DocRow key={d.id} doc={d} onOpen={onOpen} onMore={() => setMore(d)} />)}</div></>}
        <p className="muted" style={{ fontSize: 13 }}>Saved chats, pinned messages and artifacts will join this list in later stages.</p>
      </div></main>
      {more && <DocActions doc={more} onClose={() => setMore(null)} />}
    </>
  );
}
