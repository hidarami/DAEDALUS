import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { MessageSquare, FolderKanban, Library, Shapes, Settings, Plus, Search, Folder, Pin, X } from "lucide-react";
import { db, type Chat, type Folder as FolderRow } from "../data/db";
import { monthUsage, fmtCost, fmtTok } from "../providers/usage";
import { ChatDialog } from "./ChatMenus";
import { FolderDialog } from "./FolderDialog";
import { useLongPress } from "./useLongPress";
import { budgetAlertsOn, budgetAmount } from "../settings/notify";

export type View = "chat" | "projects" | "library" | "artifacts" | "settings";
const NAV: { id: View; label: string; Icon: typeof Library }[] = [
  { id: "chat", label: "Chats", Icon: MessageSquare }, { id: "projects", label: "Projects", Icon: FolderKanban },
  { id: "library", label: "Library", Icon: Library }, { id: "artifacts", label: "Artifacts", Icon: Shapes }, { id: "settings", label: "Settings", Icon: Settings },
];
interface Props { view: View; activeId: string | null; onGo: (v: View) => void; onNewChat: () => void; onOpenChat: (id: string) => void;
  onDeleted: (id: string) => void; onMoved: (id: string) => void; onToast: (m: string) => void; onClose: () => void }

/** One chat in the list. No buttons on the row: tap opens it, press and hold shows its options. */
function ChatRow({ c, active, project, onOpen, onLong }: { c: Chat; active: boolean; project?: string; onOpen: () => void; onLong: () => void }) {
  const lp = useLongPress(onLong);
  return (
    <div className="row chat-row pressable" aria-current={active ? "true" : undefined} {...lp}>
      {c.pinned && <Pin size={14} strokeWidth={1.5} className="pin-ico" aria-label="Pinned" />}
      <button className="grow ellip row-main" onClick={onOpen}>{c.title}{project && <small className="muted" style={{ display: "block" }}>{project}</small>}</button>
    </div>
  );
}

/** One folder. Tap filters the list, press and hold renames or deletes it. */
function FolderItem({ f, count, active, onFilter, onLong }: { f: FolderRow; count: number; active: boolean; onFilter: () => void; onLong: () => void }) {
  const lp = useLongPress(onLong);
  return (
    <div className={"row chat-row pressable" + (active ? " is-on" : "")} {...lp}>
      <Folder size={16} strokeWidth={1.5} aria-hidden />
      <button className="grow ellip row-main" onClick={onFilter} aria-pressed={active}>{f.name}</button>
      <span className="muted" style={{ fontSize: 12 }}>{count}</span>
    </div>
  );
}

export function Drawer({ view, activeId, onGo, onNewChat, onOpenChat, onDeleted, onMoved, onToast, onClose }: Props) {
  const [q, setQ] = useState(""), [searchOpen, setSearchOpen] = useState(false);
  const [folder, setFolder] = useState<string | null>(null);
  const [creating, setCreating] = useState(false), [editing, setEditing] = useState<FolderRow | null>(null);
  const [actions, setActions] = useState<Chat | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const all = useLiveQuery(() => db.chats.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const folders = useLiveQuery(() => db.folders.orderBy("createdAt").toArray(), []) ?? [];
  const projects = useLiveQuery(() => db.projects.toArray(), []) ?? [];
  const t = q.trim().toLowerCase();
  const hits = useLiveQuery(async () => t ? new Set((await db.messages.filter(m => m.text.toLowerCase().includes(t)).toArray()).map(m => m.chatId)) : null, [t]);
  // Pinned chats come first, then the rest by most recent.
  const list = all.filter(c => (!folder || c.folderId === folder) && (!t || c.title.toLowerCase().includes(t) || !!hits?.has(c.id))).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt);
  const u = monthUsage(), budget = budgetAmount(), over = budget > 0 && u.cost > budget;
  const startNewChat = () => { onNewChat(); onClose(); };
  const closeSearch = () => { setQ(""); setSearchOpen(false); };
  const toggleSearch = () => { if (searchOpen) closeSearch(); else { setSearchOpen(true); setTimeout(() => searchRef.current?.focus(), 0); } };

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" aria-label="Menu">
        <div className="drawer-head">
          <span className="brand">DAEDALUS</span>
          <div className="drawer-tools">
            <button className="ib" aria-label="New chat" onClick={startNewChat}><Plus size={20} strokeWidth={1.5} aria-hidden /></button>
            <button className="ib" aria-label="Search chats" aria-expanded={searchOpen} aria-controls="drawer-search" onClick={toggleSearch}>
              <Search size={20} strokeWidth={1.5} aria-hidden />
            </button>
          </div>
        </div>
        {searchOpen && (
          <div className="drawer-search" id="drawer-search">
            <Search size={16} strokeWidth={1.5} aria-hidden />
            <input ref={searchRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Search chats" aria-label="Search chats" autoFocus />
            <button className="ib sm" aria-label={q ? "Clear search" : "Close search"} onClick={() => { if (q) { setQ(""); searchRef.current?.focus(); } else closeSearch(); }}>
              <X size={16} strokeWidth={1.5} aria-hidden />
            </button>
          </div>
        )}
        <nav className="nav" aria-label="Sections">
          {NAV.map(({ id, label, Icon }) => <button key={id} aria-current={view === id ? "page" : undefined} onClick={() => { onGo(id); onClose(); }}><Icon size={20} strokeWidth={1.5} aria-hidden />{label}</button>)}
        </nav>
        <div className="drawer-scroll">
          <div className="section"><span className="eyebrow">Folders</span><button className="ib sm" aria-label="New folder" onClick={() => setCreating(true)}><Plus size={16} aria-hidden /></button></div>
          {folders.length === 0 && <p className="faint">No folders yet</p>}
          {folders.map(f => (
            <FolderItem key={f.id} f={f} count={all.filter(c => c.folderId === f.id).length} active={folder === f.id}
              onFilter={() => setFolder(folder === f.id ? null : f.id)} onLong={() => setEditing(f)} />
          ))}
          <div className="section"><span className="eyebrow">{t ? "Results" : folder ? folders.find(f => f.id === folder)?.name ?? "Recents" : "Recents"}</span></div>
          {list.length === 0 && <p className="faint">{t ? "No chats match." : "Chats you start will appear here."}</p>}
          {list.map(c => <ChatRow key={c.id} c={c} active={c.id === activeId} project={projects.find(x => x.id === c.projectId)?.name} onOpen={() => { onOpenChat(c.id); onClose(); }} onLong={() => setActions(c)} />)}
          {list.length > 0 && <p className="faint hint">Press and hold a chat or folder for options</p>}
        </div>
        <div className="usage">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span>This month</span><span><span className="d-observed">{fmtTok(u.inTok + u.outTok)} tokens</span> · <span className="d-estimate">{fmtCost(u.cost)}</span></span></div>
          {over && budgetAlertsOn() && <p style={{ marginTop: 4, fontSize: 11, color: "var(--muted)" }}>Over your {fmtCost(budget)} monthly budget</p>}
        </div>
      </aside>
      {actions && <ChatDialog chat={actions} onClose={() => setActions(null)} onDeleted={onDeleted} onMoved={onMoved} onToast={onToast} />}
      {creating && <FolderDialog siblings={folders} onClose={() => setCreating(false)} onCreated={() => onToast("Folder created")} />}
      {editing && <FolderDialog folder={editing} siblings={folders} onClose={() => setEditing(null)}
        onRenamed={() => onToast("Folder renamed")}
        onDeleted={() => { if (folder === editing.id) setFolder(null); onToast("Folder deleted. Its chats were kept."); }} />}
    </>
  );
}
