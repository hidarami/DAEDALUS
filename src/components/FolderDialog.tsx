import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { createFolder, deleteFolder, renameFolder, type Folder } from "../data/db";
import { Dialog } from "./Dialog";

type Step = "menu" | "name" | "delete";
const MAX = 60;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * Creating, renaming and deleting a folder, always in a modal dialog.
 * The name field is uncontrolled and saved only on Enter or the button, never while typing:
 * that is what used to garble letters when the sidebar input re-rendered on every keystroke.
 */
export function FolderDialog({ folder, siblings, layer, onClose, onCreated, onRenamed, onDeleted }: {
  folder?: Folder; siblings: Folder[]; layer?: boolean;
  onClose: () => void; onCreated?: (id: string) => void; onRenamed?: (name: string) => void; onDeleted?: () => void;
}) {
  const [step, setStep] = useState<Step>(folder ? "menu" : "name");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = !folder ? "New folder" : step === "delete" ? "Delete folder?" : step === "name" ? "Rename folder" : folder.name;
  const title = !folder || step === "name" ? (folder ? "New name" : "Folder name") : "";

  const check = (name: string): string => {
    if (!name) return "Give the folder a name.";
    if (name.length > MAX) return `Keep it under ${MAX} characters.`;
    if (siblings.some(f => f.id !== folder?.id && f.name.toLowerCase() === name.toLowerCase())) return "A folder with that name already exists.";
    return "";
  };

  const submit = async (form: HTMLFormElement) => {
    const input = form.elements.namedItem("folder-name") as HTMLInputElement | null;
    const name = clean(input?.value ?? "");
    const bad = check(name);
    if (bad) { setError(bad); input?.focus(); return; }
    setBusy(true);
    try {
      if (folder) { await renameFolder(folder.id, name); onRenamed?.(name); }
      else { const f = await createFolder(name); onCreated?.(f.id); }
      onClose();
    } catch { setError("Couldn't save the folder. Try again."); setBusy(false); }
  };

  const remove = async () => {
    if (!folder) return;
    setBusy(true);
    try { await deleteFolder(folder.id); onDeleted?.(); onClose(); }
    catch { setError("Couldn't delete the folder. Try again."); setBusy(false); }
  };

  return (
    <Dialog title={heading} onClose={onClose} layer={layer}>
      {folder && step === "menu" && <div className="dlg-list">
        <button className="dlg-opt" onClick={() => { setError(""); setStep("name"); }}><Pencil size={18} strokeWidth={1.5} aria-hidden /><span className="grow">Rename</span></button>
        <button className="dlg-opt danger" onClick={() => { setError(""); setStep("delete"); }}><Trash2 size={18} strokeWidth={1.5} aria-hidden /><span className="grow">Delete</span></button>
      </div>}

      {step === "name" && <form onSubmit={e => { e.preventDefault(); void submit(e.currentTarget); }}>
        <div className="search" style={{ height: 46 }}>
          {/* Uncontrolled on purpose: the value lives in the field until it is saved. */}
          <input name="folder-name" autoFocus defaultValue={folder?.name ?? ""} placeholder={folder ? "Folder name" : "e.g. Biology"}
            aria-label={title} autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" autoComplete="off"
            onChange={() => { if (error) setError(""); }} />
        </div>
        {error && <p className="dlg-error" role="alert">{error}</p>}
        <div className="dlg-actions">
          <button type="button" className="btn" onClick={() => { if (folder) { setError(""); setStep("menu"); } else onClose(); }}>Cancel</button>
          <button type="submit" className="btn primary" disabled={busy}>{folder ? "Save" : "Create"}</button>
        </div>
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
