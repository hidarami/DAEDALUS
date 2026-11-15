import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Menu, Plus, FolderKanban, ChevronRight } from "lucide-react";
import { db, type Project } from "../data/db";
import { createProject } from "../projects/store";

function Row({ p, onOpen }: { p: Project; onOpen: (id: string) => void }) {
  const chats = useLiveQuery(() => db.chats.where("projectId").equals(p.id).count(), [p.id]) ?? 0;
  return (
    <button className="card-row" style={{ width: "100%", textAlign: "left" }} onClick={() => onOpen(p.id)}>
      <span className="ico-s"><FolderKanban size={20} strokeWidth={1.5} aria-hidden /></span>
      <span className="grow ellip"><span style={{ fontWeight: 500 }}>{p.name}</span><small>{p.docIds.length} {p.docIds.length === 1 ? "document" : "documents"} · {chats} {chats === 1 ? "chat" : "chats"}</small></span>
      <ChevronRight size={18} strokeWidth={1.5} aria-hidden />
    </button>
  );
}
export function ProjectsScreen({ onMenu, onOpen }: { onMenu: () => void; onOpen: (id: string) => void }) {
  const projects = useLiveQuery(() => db.projects.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const [adding, setAdding] = useState(false), [name, setName] = useState("");
  const create = async () => { if (!name.trim()) return; const p = await createProject(name); setName(""); setAdding(false); onOpen(p.id); };
  return (
    <>
      <header className="topbar"><button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button></header>
      <main className="scroll"><div className="empty" style={{ paddingTop: 8 }}>
        <h1 className="h1">Projects</h1>
        <p className="serif muted">{projects.length ? "Each project keeps its own instructions, documents and chats together." : "A project keeps the instructions, documents and chats for one subject together, so every chat in it already knows the material."}</p>
        {adding ? (
          <div className="search" style={{ height: 48 }}><input autoFocus value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && create()} placeholder="Project name, e.g. Biology" aria-label="Project name" />
            <button className="btn primary" style={{ height: 36, padding: "0 14px" }} disabled={!name.trim()} onClick={create}>Create</button></div>
        ) : <button className="btn primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />New project</button>}
        <div className="list">{projects.map(p => <Row key={p.id} p={p} onOpen={onOpen} />)}</div>
      </div></main>
    </>
  );
}
