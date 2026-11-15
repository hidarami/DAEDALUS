import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, deleteChat, type Chat, type Folder } from "../data/db";

export function ChatActions({ chat, folders, onClose, onDeleted, onMoved }: { chat: Chat; folders: Folder[]; onClose: () => void; onDeleted: (id: string) => void; onMoved?: (id: string) => void }) {
  const [title, setTitle] = useState(chat.title);
  const [fid, setFid] = useState(chat.folderId);
  const [confirm, setConfirm] = useState(false), [pid, setPid] = useState(chat.projectId);
  const projects = useLiveQuery(() => db.projects.toArray(), []) ?? [];
  const setProject = async (id?: string) => { setPid(id); await db.chats.update(chat.id, { projectId: id, system: undefined }); onMoved?.(chat.id); }; // instructions are rebuilt for the new project
  const move = async (id?: string) => { setFid(id); await db.chats.update(chat.id, { folderId: id }); };
  const done = async () => { if (title.trim() && title.trim() !== chat.title) await db.chats.update(chat.id, { title: title.trim() }); onClose(); };
  return (
    <>
      <div className="scrim" style={{ zIndex: 22 }} onClick={done} />
      <section className="sheet" style={{ zIndex: 23 }} aria-label="Chat options">
        <div className="grab" />
        <p className="eyebrow">Title</p>
        <div className="search" style={{ height: 44, margin: "8px 0 16px" }}><input value={title} onChange={e => setTitle(e.target.value)} aria-label="Chat title" /></div>
        <p className="eyebrow">Folder</p>
        <div className="chips" style={{ margin: "8px 0 20px" }}>
          <button className="chip" aria-pressed={!fid} onClick={() => move(undefined)}>None</button>
          {folders.map(f => <button key={f.id} className="chip" aria-pressed={fid === f.id} onClick={() => move(f.id)}>{f.name}</button>)}
        </div>
        {projects.length > 0 && <><p className="eyebrow">Project</p><div className="chips" style={{ margin: "8px 0 20px" }}><button className="chip" aria-pressed={!pid} onClick={() => setProject(undefined)}>None</button>
          {projects.map(pr => <button key={pr.id} className="chip" aria-pressed={pid === pr.id} onClick={() => setProject(pr.id)}>{pr.name}</button>)}</div></>}
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn primary" style={{ flex: 1 }} onClick={done}>Done</button>
          <button className="btn" style={{ color: "var(--danger)" }} onClick={async () => { if (!confirm) return setConfirm(true); await deleteChat(chat.id); onDeleted(chat.id); onClose(); }}>{confirm ? "Tap again to delete" : "Delete"}</button>
        </div>
      </section>
    </>
  );
}
