import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../data/db";
import { addMemory, clearMemories, deleteMemory, setMemoryOn, updateMemory } from "../../memory/store";
import { getInstructions, setInstructions, getVisuals, setVisuals, type Visuals } from "../../providers/prefs";
import { usePref } from "../../providers/usePref";
import { useFlag } from "../../settings/prefs";
import { ConfirmButton, Group, SettingsPage, TextRow, ToggleRow } from "./parts";

export function CapabilitiesPage({ onBack, onMenu }: { onBack: () => void; onMenu: () => void }) {
  const [vis, setVis] = useState<Visuals>(getVisuals);
  const [cites, setCites] = usePref("ws.cites", "show");
  const [searchDefault, setSearchDefault] = useFlag("searchDefault");
  const [autoMem, setAutoMem] = useFlag("memoryAuto");
  const [mem, setMem] = usePref("ws.memory", "1");
  const memoryEnabled = mem !== "0";
  const items = useLiveQuery(() => db.memories.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const [draft, setDraft] = useState(""), [edit, setEdit] = useState<string | null>(null), [text, setText] = useState("");
  const setMemory = (on: boolean) => { setMemoryOn(on); setMem(on ? "1" : "0"); };
  return (
    <SettingsPage title="Capabilities" onBack={onBack} onMenu={onMenu}>
      <Group title="Answers" note="Visuals apply to new chats. A chat keeps the style it started with, so the provider can cache it.">
        <div className="settings-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
          <span className="t">Visuals in answers</span>
          <small>Rich lets the AI draw charts, diagrams, explainers and calculators inside its answers.</small>
          <div className="seg" role="radiogroup" aria-label="Visuals">
            {(["rich", "simple"] as Visuals[]).map(m => <button key={m} role="radio" aria-checked={vis === m} onClick={() => { setVis(m); setVisuals(m); }}>{m === "rich" ? "Rich" : "Simple"}</button>)}
          </div>
        </div>
        <ToggleRow title="Citation numbers" hint="Show small numbers after sentences that came from a web source. The Sources button still lists everything it used." checked={cites === "show"} onChange={v => setCites(v ? "show" : "hide")} />
        <ToggleRow title="Web search by default" hint="Start every new chat with the globe switched on. You can still turn it off in the message box." checked={searchDefault} onChange={setSearchDefault} />
      </Group>

      <Group title="Custom instructions" note="Applies to new chats. A chat keeps the instructions it started with. Saved when you leave the box.">
        <TextRow title="Instructions" defaultValue={getInstructions()} placeholder="e.g. Explain simply. Transcribe word for word when I ask." multiline onSave={v => setInstructions(v)} />
      </Group>

      <Group title="Memory" note="Memory keeps durable things it can reuse in later chats — what you study, projects, definitions, preferences — not your personal details or one-off questions. Temporary chats never use or change it.">
        <ToggleRow title="Use memory" checked={memoryEnabled} onChange={setMemory} />
        <ToggleRow title="Learn from conversations" hint="Notice and save durable facts automatically. Costs one small extra request per answer." checked={autoMem} onChange={setAutoMem} disabled={!memoryEnabled} />
        {memoryEnabled && items.length === 0 && <div className="settings-row"><span className="muted">Nothing saved yet.</span></div>}
        {memoryEnabled && items.map(m => (
          <div key={m.id} className="mem" style={{ paddingLeft: 16, paddingRight: 16 }}>
            {edit === m.id
              ? <input className="field sm" autoFocus value={text} aria-label="Edit memory" onChange={e => setText(e.target.value)} onBlur={async () => { if (text.trim()) await updateMemory(m.id, text); setEdit(null); }} onKeyDown={e => e.key === "Enter" && e.currentTarget.blur()} />
              : <><span className="grow">{m.text}{m.source === "ai" && <small className="muted"> · saved by the AI</small>}</span>
                <button className="mem-btn" onClick={() => { setEdit(m.id); setText(m.text); }} aria-label={`Edit: ${m.text}`}>Edit</button>
                <button className="mem-btn" onClick={() => void deleteMemory(m.id)} aria-label={`Delete: ${m.text}`}>Delete</button></>}
          </div>))}
        {memoryEnabled && <div className="settings-row" style={{ gap: 8, flexWrap: "wrap" }}>
          <input className="field" style={{ marginTop: 0, flex: 1, minWidth: 160 }} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Add something to remember" aria-label="Add a memory"
            onKeyDown={async e => { if (e.key === "Enter" && draft.trim()) { await addMemory(draft, "you"); setDraft(""); } }} />
          <button className="btn" style={{ height: 40 }} disabled={!draft.trim()} onClick={async () => { await addMemory(draft, "you"); setDraft(""); }}>Add</button>
        </div>}
        {memoryEnabled && items.length > 0 && <div className="settings-row" style={{ justifyContent: "flex-start" }}>
          <ConfirmButton label="Clear all memories" confirmLabel="Tap again to clear all" run={() => clearMemories()} />
        </div>}
      </Group>

      <p className="settings-note">Memory is off for temporary chats, and it is never sent to the provider unless you have it on.</p>
    </SettingsPage>
  );
}
