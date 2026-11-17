import { useEffect, useRef, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { createFolder, deleteFolder, renameFolder, type Folder } from "../data/db";
import { Dialog } from "./Dialog";

type Step = "menu" | "name" | "delete";
const MAX = 60;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * Creating, renaming and deleting a folder in a modal dialog.
 * Renaming autosaves after a short pause, so there is no Save/Cancel to think about.
 * The field is uncontrolled and never remounted while typing, which is what used to garble letters.
 */
export function FolderDialog({ folder, siblings, layer, onClose, onCreated, onRenamed, onDeleted }: {
  folder?: Folder; siblings: Folder[]; layer?: boolean;
  onClose: () => void; onCreated?: (id: string) => void; onRenamed?: (name: string) => void; onDeleted?: () => void;
}) {
  const [step, setStep] = useState<Step>(folder ? "menu" : "name");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null), timer = useRef<number | undefined>(undefined);
  const heading = !folder ? "New folder" : step === "delete" ? "Delete folder?" : step === "name" ? "Rename folder" : folder.name;
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const check = (name: string): string => {
    if (!name) return "Give the folder a name.";
    if (name.length > MAX) return `Keep it under ${MAX} characters.`;
    if (siblings.some(f => f.id !== folder?.id && f.name.toLowerCase() === name.toLowerCase())) return "A folder with that name already exists.";
    return "";
  };

  const flushRename = async () => {
    if (!folder) return;
    const name = clean(inputRef.current?.value ?? "");
    const bad = check(name);
    setError(bad);
    if (bad) return;
    if (name === folder.name) return;
    try { await renameFolder(folder.id, name); onRenamed?.(name); } catch { setError("Couldn't save the folder. Try again."); }
  };
  const scheduleRename = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => void flushRename(), 500); };
  const close = async () => {
    window.clearTimeout(timer.current);
    if (folder && step === "name") await flushRename();
    onClose();
  };

  const create = async () => {
    const name = clean(inputRef.current?.value ?? "");
    const bad = check(name);
    if (bad) { setError(bad); inputRef.current?.focus(); return; }
    setBusy(true);
    try { const f = await createFolder(name); onCreated?.(f.id); onClose(); }
    catch { setError("Couldn't save the folder. Try again."); setBusy(false); }
  };
  const remove = async () => {
    if (!folder) return;
    setBusy(true);
    try { await deleteFolder(folder.id); onDeleted?.(); onClose(); }
    catch { setError("Couldn't delete the folder. Try again."); setBusy(false); }
  };

  return (
    <Dialog title={heading} onClose={() => void close()} layer={layer}>
      {folder && step === "menu" && <div className="dlg-list">
        <button className="dlg-opt" onClick={() => { setError(""); setStep("name"); }}><Pencil size={18} strokeWidth={1.5} aria-hidden /><span className="grow">Rename</span></button>
        <button className="dlg-opt danger" onClick={() => { setError(""); setStep("delete"); }}><Trash2 size={18} strokeWidth={1.5} aria-hidden /><span className="grow">Delete</span></button>
      </div>}

      {step === "name" && <form onSubmit={e => { e.preventDefault(); if (folder) void close(); else void create(); }}>
        <div className="search" style={{ height: 46 }}>
          {/* Uncontrolled on purpose: the value lives in the field until it is saved. */}
          <input ref={inputRef} name="folder-name" autoFocus defaultValue={folder?.name ?? ""} placeholder={folder ? "Folder name" : "e.g. Biology"}
            aria-label="Folder name" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" autoComplete="off"
            onChange={() => { if (error) setError(""); if (folder) scheduleRename(); }}
            onBlur={() => { if (folder) void flushRename(); }} />
        </div>
        {error && <p className="dlg-error" role="alert">{error}</p>}
        {folder ? <>
          <p className="dlg-hint" style={{ marginTop: 8 }}>Saved as you type.</p>
          <div className="dlg-actions"><button type="submit" className="btn primary">Done</button></div>
        </> : <div className="dlg-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={busy}>Create</button>
        </div>}
      </form>}

      {step === "delete" && <>
        <p className="dlg-hint">Its chats are kept; they just stop being filed under a folder. This can't be undone.</p>
        {error && <p className="dlg-error" role="alert">{error}</p>}
        <div className="dlg-actions">
          <button className="btn" onClick={() => { setError(""); setStep("menu"); }}>Cancel</button>
          <button className="btn danger" disabled={busy} onClick={() => void remove()}>Delete</button>
        </div>
      </>}
    </Dialog>
  );
}
