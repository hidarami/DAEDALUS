import { useState } from "react";
import { monthUsage, fmtCost, fmtTok } from "../providers/usage";
import { MessageSquare, FolderKanban, Library, Shapes, Settings, Plus, Search, Folder } from "lucide-react";

export type View = "chat" | "projects" | "library" | "artifacts" | "settings";
const NAV: { id: View; label: string; Icon: typeof Library }[] = [
  { id: "chat", label: "Chats", Icon: MessageSquare },
  { id: "projects", label: "Projects", Icon: FolderKanban },
  { id: "library", label: "Library", Icon: Library },
  { id: "artifacts", label: "Artifacts", Icon: Shapes },
  { id: "settings", label: "Settings", Icon: Settings },
];

interface Props { view: View; temporary: boolean; onTemporary: (v: boolean) => void; onGo: (v: View) => void; onNewChat: () => void; onClose: () => void }

export function Drawer({ view, temporary, onTemporary, onGo, onNewChat, onClose }: Props) {
  const [q, setQ] = useState("");
  const u = monthUsage();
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
          {NAV.map(({ id, label, Icon }) => (
            <button key={id} aria-current={view === id ? "page" : undefined} onClick={() => { onGo(id); onClose(); }}><Icon size={20} strokeWidth={1.5} aria-hidden />{label}</button>
          ))}
        </nav>
        <div className="section"><span className="label">Folders</span><button className="ib" style={{ width: 32, height: 32 }} aria-label="New folder"><Plus size={16} aria-hidden /></button></div>
        <p className="faint"><Folder size={14} style={{ verticalAlign: -2, marginRight: 6 }} aria-hidden />No folders yet</p>
        <div className="section"><span className="label">Recents</span></div>
        <p className="faint">Chats you start will appear here.</p>
        <div className="usage">
          <div style={{ display: "flex", justifyContent: "space-between" }}><span>This month</span><span><span className="d-observed">{fmtTok(u.inTok + u.outTok)} tokens</span> · <span className="d-estimate">{fmtCost(u.cost)}</span></span></div>
        </div>
      </aside>
    </>
  );
}
