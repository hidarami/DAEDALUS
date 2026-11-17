import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Pin, Share2, Pencil, FolderPlus, House, FolderKanban, Trash2, Check, ArrowRightLeft } from "lucide-react";
import { db, deleteChat, loadChat, type Chat } from "../data/db";
import { renameChat, setChatFolder, setChatProject, shareChat, toggleHome, togglePin } from "../chat/ops";
import type { Msg } from "../providers/chat";
import { Dialog } from "./Dialog";
import { FolderDialog } from "./FolderDialog";

export type Step = "menu" | "rename" | "folder" | "project" | "delete";
interface Ctx { goStep: (s: Step) => void; toast: (m: string) => void; close: () => void }
interface Option { icon: React.ReactNode; label: string; danger?: boolean; run: () => void | Promise<void> }

/** The options for a saved chat. Used by both the header menu and the press-and-hold dialog, so they can never drift apart. */
export function chatOptions(c: Chat, x: Ctx): Option[] {
  const ic = (I: typeof Pin) => <I size={18} strokeWidth={1.5} aria-hidden />;
  return [
    { icon: ic(Pin), label: c.pinned ? "Unpin" : "Pin", run: async () => { await togglePin(c); x.toast(c.pinned ? "Unpinned" : "Pinned to the top"); x.close(); } },
    { icon: ic(Share2), label: "Share", run: async () => { await shareChat(c.title, await loadChat(c.id)); x.close(); } },
    { icon: ic(Pencil), label: "Rename", run: () => x.goStep("rename") },
    { icon: ic(FolderPlus), label: "Add to folder", run: () => x.goStep("folder") },
    { icon: ic(House), label: c.home ? "Remove from home" : "Add to home", run: async () => { await toggleHome(c); x.toast(c.home ? "Removed from home" : "Added to home"); x.close(); } },
    { icon: ic(FolderKanban), label: "Add to project", run: () => x.goStep("project") },
    { icon: ic(Trash2), label: "Delete", danger: true, run: () => x.goStep("delete") },
  ];
}

/** Dropdown under the header's ellipsis. A temporary chat only offers what makes sense for something not yet saved. */
export function ChatDropdown({ chat, temp, msgs, title, onClose, onStep, onToast, onAdopt, onDiscard }: {
  chat?: Chat; temp: boolean; msgs: Msg[]; title: string; onClose: () => void; onStep: (s: Step) => void; onToast: (m: string) => void; onAdopt: () => void; onDiscard: () => void }) {
  const opts: Option[] = temp || !chat
    ? [{ icon: <ArrowRightLeft size={18} strokeWidth={1.5} aria-hidden />, label: "Move to chats", run: () => { onAdopt(); onClose(); } },
       { icon: <Share2 size={18} strokeWidth={1.5} aria-hidden />, label: "Share", run: async () => { await shareChat(title, msgs); onClose(); } },
       { icon: <Trash2 size={18} strokeWidth={1.5} aria-hidden />, label: "Delete", danger: true, run: () => { onDiscard(); onClose(); } }]
    : chatOptions(chat, { goStep: onStep, toast: onToast, close: onClose });
  return (
    <>
      <div className="scrim clear" onClick={onClose} />
      <div className="dropdown top-right" role="menu" aria-label="Chat options">
        {opts.map(o => <button key={o.label} role="menuitem" className={o.danger ? "danger" : ""} onClick={() => void o.run()}>{o.icon}{o.label}</button>)}
      </div>
    </>
  );
}

/** Press-and-hold dialog, and the follow-up steps (rename, folder, project, delete) for both menus. */
export function ChatDialog({ chat, start = "menu", onClose, onDeleted, onMoved, onToast }: { chat: Chat; start?: Step; onClose: () => void; onDeleted: (id: string) => void; onMoved: (id: string) => void; onToast: (m: string) => void }) {
  const live = useLiveQuery(() => db.chats.get(chat.id), [chat.id]) ?? chat;
  const folders = useLiveQuery(() => db.folders.orderBy("createdAt").toArray(), []) ?? [], projects = useLiveQuery(() => db.projects.toArray(), []) ?? [];
  const [step, setStep] = useState<Step>(start), [newFolder, setNewFolder] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null), titleTimer = useRef<number | undefined>(undefined);
  const heading: Record<Step, string> = { menu: live.title, rename: "Rename chat", folder: "Add to folder", project: "Add to project", delete: "Delete this chat?" };
  const Row = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => <button className="dlg-opt" role="radio" aria-checked={on} onClick={onClick}><span className="grow">{label}</span>{on && <Check size={18} aria-hidden />}</button>;
  // The title field stays uncontrolled and autosaves after a pause, so typing can't be garbled and there is no Save button.
  const saveTitle = async () => {
    const name = (titleRef.current?.value ?? "").replace(/\s+/g, " ").trim();
    if (!name || name === live.title) return;
    await renameChat(live.id, name);
  };
  const scheduleTitle = () => { window.clearTimeout(titleTimer.current); titleTimer.current = window.setTimeout(() => void saveTitle(), 500); };
  const close = async () => { window.clearTimeout(titleTimer.current); if (step === "rename") await saveTitle(); onClose(); };
  return (
    <>
      <Dialog title={heading[step]} onClose={close}>
        {step === "menu" && <div className="dlg-list">{chatOptions(live, { goStep: setStep, toast: onToast, close }).map(o => <button key={o.label} className={`dlg-opt ${o.danger ? "danger" : ""}`} onClick={() => void o.run()}>{o.icon}<span className="grow">{o.label}</span></button>)}</div>}
        {step === "rename" && <>
          <div className="search" style={{ height: 46 }}><input ref={titleRef} autoFocus defaultValue={live.title} aria-label="Chat title"
            onChange={scheduleTitle} onBlur={() => void saveTitle()} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} /></div>
          <p className="dlg-hint" style={{ marginTop: 8 }}>Saved as you type.</p>
          <div className="dlg-actions"><button className="btn primary" onClick={() => void close()}>Done</button></div></>}
        {step === "folder" && <div className="dlg-list" role="radiogroup" aria-label="Folders">
          <Row on={!live.folderId} label="No folder" onClick={async () => { await setChatFolder(live.id, undefined); close(); }} />
          {folders.map(f => <Row key={f.id} on={live.folderId === f.id} label={f.name} onClick={async () => { await setChatFolder(live.id, f.id); onToast(`Added to ${f.name}`); close(); }} />)}
          <button className="dlg-opt" onClick={() => setNewFolder(true)}><FolderPlus size={18} strokeWidth={1.5} aria-hidden /><span className="grow">New folder…</span></button>
        </div>}
        {step === "project" && <div className="dlg-list" role="radiogroup" aria-label="Projects">
          {projects.length === 0 && <p className="muted" style={{ fontSize: 13, padding: "4px 2px" }}>No projects yet. Create one from Projects in the menu.</p>}
          {projects.length > 0 && <Row on={!live.projectId} label="No project" onClick={async () => { await setChatProject(live.id, undefined); onMoved(live.id); close(); }} />}
          {projects.map(p => <Row key={p.id} on={live.projectId === p.id} label={p.name} onClick={async () => { await setChatProject(live.id, p.id); onMoved(live.id); onToast(`Added to ${p.name}`); close(); }} />)}</div>}
        {step === "delete" && <>
          <p className="dlg-hint">This chat and its photos will be removed from this device. This can't be undone.</p>
          <div className="dlg-actions"><button className="btn" onClick={close}>Cancel</button>
            <button className="btn danger" onClick={async () => { await deleteChat(live.id); onDeleted(live.id); close(); }}>Delete</button></div></>}
      </Dialog>
      {newFolder && <FolderDialog layer siblings={folders} onClose={() => setNewFolder(false)}
        onCreated={async (id) => { await setChatFolder(live.id, id); onToast("Added to folder"); close(); }} />}
    </>
  );
}
