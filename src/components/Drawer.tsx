import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { MessageSquare, FolderKanban, Library, Shapes, Settings, Plus, Search, Folder, MoreHorizontal } from "lucide-react";
import { db, uid, type Chat } from "../data/db";
import { monthUsage, fmtCost, fmtTok } from "../providers/usage";
import { ChatActions } from "./ChatActions";

export type View = "chat" | "projects" | "library" | "artifacts" | "settings";
const NAV: { id: View; label: string; Icon: typeof Library }[] = [
  { id: "chat", label: "Chats", Icon: MessageSquare }, { id: "projects", label: "Projects", Icon: FolderKanban },
  { id: "library", label: "Library", Icon: Library }, { id: "artifacts", label: "Artifacts", Icon: Shapes }, { id: "settings", label: "Settings", Icon: Settings },
];
interface Props { view: View; activeId: string | null; temporary: boolean; onTemporary: (v: boolean) => void; onGo: (v: View) => void;
  onNewChat: () => void; onOpenChat: (id: string) => void; onDeleted: (id: string) => void; onMoved: (id: string) => void; onClose: () => void }

export function Drawer({ view, activeId, temporary, onTemporary, onGo, onNewChat, onOpenChat, onDeleted, onMoved, onClose }: Props) {
  const [q, setQ] = useState(""); const [folder, setFolder] = useState<string | null>(null);
  const [adding, setAdding] = useState(false); const [name, setName] = useState(""); const [actions, setActions] = useState<Chat | null>(null);
  const all = useLiveQuery(() => db.chats.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const folders = useLiveQuery(() => db.folders.orderBy("createdAt").toArray(), []) ?? [];
  const projects = useLiveQuery(() => db.projects.toArray(), []) ?? [];
  const t = q.trim().toLowerCase();
  const hits = useLiveQuery(async () => t ? new Set((await db.messages.filter(m => m.text.toLowerCase().includes(t)).toArray()).map(m => m.chatId)) : null, [t]);
  const list = all.filter(c => (!folder || c.folderId === folder) && (!t || c.title.toLowerCase().includes(t) || !!hits?.has(c.id)));
  const u = monthUsage();
  const addFolder = async () => { if (name.trim()) await db.folders.add({ id: uid(), name: name.trim(), createdAt: Date.now() }); setName(""); setAdding(false); };

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" aria-label="Menu">
        <label className="search"><Search size={16} aria-hidden /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search chats" aria-label="Search chats" /></label>
        <button className="btn primary" style={{ marginTop: 12 }} onClick={() => { onNewChat(); onClose(); }}><Plus size={18} aria-hidden />New chat</button>
        <div className="row" style={{ justifyContent: "space-between", marginTop: 4 }}>
          <span>Temporary chat</span>
          <button className="toggle" role="switch" aria-checked={temporary} aria-label="Temporary chat" onClick={() => onTemporary(!temporary)} />
        </div>
        <nav className="nav" aria-label="Sections">
          {NAV.map(({ id, label, Icon }) => <button key={id} aria-current={view === id ? "page" : undefined} onClick={() => { onGo(id); onClose(); }}><Icon size={20} strokeWidth={1.5} aria-hidden />{label}</button>)}
        </nav>
        <div className="drawer-scroll">
          <div className="section"><span className="eyebrow">Folders</span><button className="ib sm" aria-label="New folder" onClick={() => setAdding(a => !a)}><Plus size={16} aria-hidden /></button></div>
          {adding && <label className="search" style={{ margin: "0 0 4px" }}><input autoFocus value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && addFolder()} onBlur={addFolder} placeholder="Folder name" aria-label="Folder name" /></label>}
          {folders.length === 0 && !adding && <p className="faint">No folders yet</p>}
          {folders.map(f => (
            <button key={f.id} className="row" aria-pressed={folder === f.id} onClick={() => setFolder(folder === f.id ? null : f.id)}>
              <Folder size={16} strokeWidth={1.5} aria-hidden /><span className="grow ellip">{f.name}</span><span className="muted" style={{ fontSize: 12 }}>{all.filter(c => c.folderId === f.id).length}</span>
            </button>
          ))}
          <div className="section"><span className="eyebrow">{t ? "Results" : folder ? folders.find(f => f.id === folder)?.name ?? "Recents" : "Recents"}</span></div>
          {list.length === 0 && <p className="faint">{t ? "No chats match." : "Chats you start will appear here."}</p>}
          {list.map(c => (
            <div key={c.id} className="row chat-row" aria-current={c.id === activeId ? "true" : undefined}>
              <button className="grow ellip row-main" onClick={() => { onOpenChat(c.id); onClose(); }}>{c.title}{c.projectId && projects.find(x => x.id === c.projectId) && <small className="muted" style={{ display: "block" }}>{projects.find(x => x.id === c.projectId)!.name}</small>}</button>
              <button className="ib sm" aria-label={`Options for ${c.title}`} onClick={() => setActions(c)}><MoreHorizontal size={16} strokeWidth={1.5} /></button>
            </div>
          ))}
        </div>
        <div className="usage"><div style={{ display: "flex", justifyContent: "space-between" }}><span>This month</span><span><span className="d-observed">{fmtTok(u.inTok + u.outTok)} tokens</span> · <span className="d-estimate">{fmtCost(u.cost)}</span></span></div></div>
      </aside>
      {actions && <ChatActions chat={actions} folders={folders} onClose={() => setActions(null)} onDeleted={onDeleted} onMoved={onMoved} />}
    </>
  );
}
