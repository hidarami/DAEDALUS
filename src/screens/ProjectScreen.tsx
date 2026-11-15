import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Plus, X, MessageSquarePlus, Menu } from "lucide-react";
import { db } from "../data/db";
import { deleteProject, projectTokens, updateProject } from "../projects/store";
import { DocPicker } from "../components/DocPicker";
import { KIND_LABEL } from "../artifacts/types";
import { KindIcon } from "../artifacts/icons";

interface Props { onMenu: () => void; id: string; onBack: () => void; onNewChat: () => void; onOpenChat: (id: string) => void; onOpenArtifact: (id: string) => void; onNewDoc: () => void; onOpenDoc: (id: string) => void }
export function ProjectScreen({ onMenu, id, onBack, onNewChat, onOpenChat, onOpenArtifact, onNewDoc, onOpenDoc }: Props) {
  const p = useLiveQuery(() => db.projects.get(id), [id]);
  const docs = useLiveQuery(() => db.docs.toArray(), []) ?? [];
  const chats = useLiveQuery(async () => (await db.chats.where("projectId").equals(id).toArray()).sort((a, b) => b.updatedAt - a.updatedAt), [id]) ?? [];
  const arts = useLiveQuery(async () => { const ids = new Set((await db.chats.where("projectId").equals(id).toArray()).map(c => c.id)); return (await db.artifacts.toArray()).filter(a => a.chatId && ids.has(a.chatId)).sort((a, b) => b.updatedAt - a.updatedAt); }, [id]) ?? [];
  const tokens = useLiveQuery(() => projectTokens(id), [id, p?.docIds.join(",")]) ?? 0;
  const [picking, setPicking] = useState(false), [sure, setSure] = useState(false);
  if (!p) return <><header className="topbar"><button className="ib" aria-label="Back" onClick={onBack}><ChevronLeft size={22} strokeWidth={1.5} /></button></header><main className="scroll"><p className="muted" style={{ padding: 16 }}>This project isn't available.</p></main></>;
  const mine = docs.filter(d => p.docIds.includes(d.id));
  return (
    <>
      <header className="topbar"><button className="ib" aria-label="Back" onClick={onBack}><ChevronLeft size={22} strokeWidth={1.5} /></button>
        <span style={{ fontWeight: 500 }}>Project</span><button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button></header>
      <main className="scroll"><div className="empty" style={{ paddingTop: 4, gap: 16 }}>
        <input className="title-input h1" style={{ textAlign: "left", fontSize: 28 }} key={p.id} defaultValue={p.name} aria-label="Project name" onBlur={e => e.target.value.trim() && updateProject(id, { name: e.target.value.trim() })} />
        <button className="btn primary" onClick={onNewChat}><MessageSquarePlus size={18} aria-hidden />New chat in this project</button>
        <section className="panel"><h2 className="eyebrow">Instructions</h2>
          <textarea className="field" rows={4} key={`i${p.id}`} defaultValue={p.instructions} aria-label="Project instructions" placeholder="e.g. Explain like a Grade 11 teacher. Always cite page numbers." onBlur={e => updateProject(id, { instructions: e.target.value })} />
          <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Applies to new chats in this project. A chat that has already started keeps the instructions it began with.</p></section>
        <section className="panel"><h2 className="eyebrow">Knowledge</h2>
          {mine.length === 0 && <p className="muted" style={{ fontSize: 13, margin: "8px 0" }}>No documents yet. Documents you add here are available to every chat in this project.</p>}
          {mine.map(d => <div key={d.id} className="mem"><button className="grow" style={{ textAlign: "left" }} onClick={() => onOpenDoc(d.id)}>{d.title}</button>
            <button className="mem-btn" aria-label={`Remove ${d.title}`} onClick={() => updateProject(id, { docIds: p.docIds.filter(x => x !== d.id) })}><X size={14} /></button></div>)}
          <div className="row-gap" style={{ marginTop: 12 }}><button className="btn" style={{ height: 36 }} onClick={() => setPicking(true)}>Add from Library</button><button className="btn" style={{ height: 36 }} onClick={onNewDoc}><Plus size={16} aria-hidden />New document</button></div>
          {mine.length > 0 && <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>About {tokens >= 1000 ? `${(tokens / 1000).toFixed(1)}k` : tokens} tokens, sent at the start of every chat here. Providers cache that part, so follow-up questions cost far less.{tokens > 100000 ? " That's a lot: it costs more and some models can't take it." : ""}</p>}
        </section>
        <section><h2 className="eyebrow" style={{ marginBottom: 8 }}>Chats · {chats.length}</h2>
          {chats.length === 0 ? <p className="muted" style={{ fontSize: 13 }}>No chats yet.</p> : <div className="list">{chats.map(c => <button key={c.id} className="card-row" style={{ width: "100%", textAlign: "left" }} onClick={() => onOpenChat(c.id)}><span className="grow ellip"><span style={{ fontWeight: 500 }}>{c.title}</span><small>{new Date(c.updatedAt).toLocaleDateString([], { month: "short", day: "numeric" })}</small></span></button>)}</div>}</section>
        {arts.length > 0 && <section><h2 className="eyebrow" style={{ marginBottom: 8 }}>Artifacts · {arts.length}</h2>
          <div className="list">{arts.map(a => <button key={a.id} className="card-row" style={{ width: "100%", textAlign: "left" }} onClick={() => onOpenArtifact(a.id)}><span className="ico-s"><KindIcon kind={a.kind} /></span><span className="grow ellip"><span style={{ fontWeight: 500 }}>{a.title}</span><small>{KIND_LABEL[a.kind]} · v{a.versions.length}</small></span></button>)}</div></section>}
        <button className="btn" style={{ color: "var(--danger)" }} onClick={async () => { if (!sure) return setSure(true); await deleteProject(id); onBack(); }}>{sure ? "Tap again to delete. Chats are kept." : "Delete project"}</button>
      </div></main>
      {picking && <DocPicker chosen={mine.map(d => ({ id: d.id, title: d.title, pages: 0 }))} onClose={() => setPicking(false)} onDone={refs => { void updateProject(id, { docIds: refs.map(r => r.id) }); setPicking(false); }} />}
    </>
  );
}
