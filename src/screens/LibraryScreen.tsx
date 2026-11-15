import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Menu, Plus, FileText, MessageSquare, Pin, MoreHorizontal, Search } from "lucide-react";
import { db, type Doc } from "../data/db";
import { DocActions } from "../components/DocActions";
import { KindIcon } from "../artifacts/icons";
import { KIND_LABEL, textOnly } from "../artifacts/types";

type Tab = "all" | "doc" | "chat" | "pinned" | "artifact";
const TABS: { id: Tab; label: string }[] = [{ id: "all", label: "All" }, { id: "doc", label: "Documents" }, { id: "chat", label: "Chats" }, { id: "pinned", label: "Pinned" }, { id: "artifact", label: "Artifacts" }];
interface Item { key: string; kind: Exclude<Tab, "all">; title: string; sub: string; ts: number; id: string; chatId?: string; doc?: Doc; icon: React.ReactNode }
const day = (t: number) => new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });

interface Props { onMenu: () => void; onNew: () => void; onOpenDoc: (d: Doc, hasText: boolean) => void; onOpenChat: (chatId: string, msgId?: string) => void; onOpenArtifact: (id: string) => void }
export function LibraryScreen({ onMenu, onNew, onOpenDoc, onOpenChat, onOpenArtifact }: Props) {
  const [tab, setTab] = useState<Tab>("all"), [q, setQ] = useState(""), [more, setMore] = useState<Doc | null>(null);
  const t = q.trim().toLowerCase();
  const docs = useLiveQuery(() => db.docs.toArray(), []) ?? [], chats = useLiveQuery(() => db.chats.toArray(), []) ?? [];
  const arts = useLiveQuery(() => db.artifacts.toArray(), []) ?? [], projects = useLiveQuery(() => db.projects.toArray(), []) ?? [];
  const pinned = useLiveQuery(() => db.messages.filter(m => !!m.pinned).toArray(), []) ?? [];
  const docHits = useLiveQuery(async () => (t.length >= 2 ? new Set((await db.pages.filter(p => !!p.text && p.text.toLowerCase().includes(t)).toArray()).map(p => p.docId)) : null), [t]);
  const chatHits = useLiveQuery(async () => (t.length >= 2 ? new Set((await db.messages.filter(m => m.text.toLowerCase().includes(t)).toArray()).map(m => m.chatId)) : null), [t]);
  const items = useMemo(() => {
    const pname = (id?: string) => projects.find(p => p.id === id)?.name, ctitle = (id: string) => chats.find(c => c.id === id)?.title ?? "a chat";
    const all: Item[] = [
      ...docs.map((d): Item => ({ key: `d${d.id}`, kind: "doc", id: d.id, title: d.title, sub: "Document", ts: d.updatedAt, doc: d, icon: <FileText size={20} strokeWidth={1.5} aria-hidden /> })),
      ...chats.map((c): Item => ({ key: `c${c.id}`, kind: "chat", id: c.id, title: c.title, sub: ["Chat", pname(c.projectId)].filter(Boolean).join(" · "), ts: c.updatedAt, icon: <MessageSquare size={20} strokeWidth={1.5} aria-hidden /> })),
      ...pinned.map((m): Item => ({ key: `p${m.id}`, kind: "pinned", id: m.id, chatId: m.chatId, title: (textOnly(m.text) || m.text).replace(/\s+/g, " ").slice(0, 90) || "Pinned message", sub: `Pinned in ${ctitle(m.chatId)}`, ts: m.ts, icon: <Pin size={20} strokeWidth={1.5} aria-hidden /> })),
      ...arts.map((a): Item => ({ key: `a${a.id}`, kind: "artifact", id: a.id, title: a.title, sub: `${KIND_LABEL[a.kind]} · v${a.versions.length}`, ts: a.updatedAt, icon: <KindIcon kind={a.kind} /> })),
    ];
    return all.filter(i => (tab === "all" || i.kind === tab) && (!t || i.title.toLowerCase().includes(t) || i.sub.toLowerCase().includes(t)
      || (i.kind === "doc" && !!docHits?.has(i.id)) || (i.kind === "chat" && !!chatHits?.has(i.id)))).sort((a, b) => b.ts - a.ts).slice(0, 300);
  }, [docs, chats, pinned, arts, projects, tab, t, docHits, chatHits]);
  const count = (k: Tab) => (k === "all" ? docs.length + chats.length + pinned.length + arts.length : k === "doc" ? docs.length : k === "chat" ? chats.length : k === "pinned" ? pinned.length : arts.length);
  const open = async (i: Item) => {
    if (i.kind === "doc") { const n = await db.pages.where("docId").equals(i.id).filter(p => p.status === "done").count(); onOpenDoc(i.doc!, n > 0); }
    else if (i.kind === "chat") onOpenChat(i.id); else if (i.kind === "pinned") onOpenChat(i.chatId!, i.id); else onOpenArtifact(i.id);
  };
  return (
    <>
      <header className="topbar"><button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button></header>
      <main className="scroll"><div className="empty" style={{ paddingTop: 8, gap: 12 }}>
        <h1 className="h1">Library</h1>
        <label className="search"><Search size={16} aria-hidden /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search documents, chats, pins and artifacts" aria-label="Search the library" /></label>
        <div className="chips" role="tablist" aria-label="Library filter">{TABS.map(x => <button key={x.id} role="tab" aria-selected={tab === x.id} className="chip" aria-pressed={tab === x.id} onClick={() => setTab(x.id)}>{x.label} · {count(x.id)}</button>)}</div>
        {(tab === "all" || tab === "doc") && <button className="btn primary" onClick={onNew}><Plus size={18} aria-hidden />New document</button>}
        {items.length === 0 && <p className="serif muted">{t ? "Nothing matches that search." : tab === "pinned" ? "Pin a message in a chat and it will be kept here." : tab === "doc" || tab === "all" ? "Photograph textbook pages or import a PDF and they become searchable text you can read, quote and reuse." : "Nothing here yet."}</p>}
        <div className="list">{items.map(i => (
          <div key={i.key} className="card-row">
            <button className="grow" style={{ display: "flex", gap: 12, alignItems: "center", textAlign: "left", minWidth: 0 }} onClick={() => open(i)}>
              <span className="ico-s">{i.icon}</span>
              <span className="grow ellip"><span style={{ fontWeight: 500 }}>{i.title}</span><small>{i.sub} · {day(i.ts)}</small></span></button>
            {i.kind === "doc" && <button className="ib sm" aria-label={`Options for ${i.title}`} onClick={() => setMore(i.doc!)}><MoreHorizontal size={16} strokeWidth={1.5} /></button>}
            {i.kind === "pinned" && <button className="mem-btn" aria-label={`Unpin: ${i.title}`} onClick={() => db.messages.update(i.id, { pinned: false })}>Unpin</button>}
          </div>))}</div>
      </div></main>
      {more && <DocActions doc={more} onClose={() => setMore(null)} />}
    </>
  );
}
