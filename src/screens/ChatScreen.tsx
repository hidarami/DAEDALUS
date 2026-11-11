import { useState } from "react";
import { Menu, ChevronDown, Bookmark, Plus, Mic, ArrowUp, KeyRound } from "lucide-react";
import type { ModelDef, Thinking } from "../providers/registry";

interface Props { model: ModelDef; thinking: Thinking; temporary: boolean; hasKey: boolean; onMenu: () => void; onModel: () => void; onKeys: () => void }
const STARTERS = ["Transcribe pages from my textbook", "Make a reviewer from my notes", "Quiz me on a topic"];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function ChatScreen({ model, thinking, temporary, hasKey, onMenu, onModel, onKeys }: Props) {
  const [text, setText] = useState("");
  return (
    <>
      <header className="topbar">
        <button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button>
        <button className="pill" onClick={onModel} aria-label="Choose model and thinking">{model.name}<ChevronDown size={14} aria-hidden /></button>
        <button className="ib" aria-label="Pinned messages"><Bookmark size={20} strokeWidth={1.5} /></button>
      </header>
      <main className="scroll">
        <div className="empty">
          <h1 className="h1">{temporary ? "Temporary chat" : "What are we studying today?"}</h1>
          <p className="serif muted">{temporary ? "Nothing here is saved to history or memory." : "Upload pages, ask a question, or start from an idea."}</p>
          {!hasKey && (
            <div className="notice" role="status">
              <KeyRound size={18} strokeWidth={1.5} aria-hidden style={{ marginTop: 2, flexShrink: 0 }} />
              <div><strong>Connect {model.name} to start</strong><span className="muted">Add your API key. It stays on this device.</span>
                <div style={{ marginTop: 8 }}><button className="btn" style={{ height: 36 }} onClick={onKeys}>Add API key</button></div></div>
            </div>
          )}
          <div className="chips">{STARTERS.map(s => <button key={s} className="chip" onClick={() => setText(s)}>{s}</button>)}</div>
        </div>
      </main>
      <form className="composer" onSubmit={e => e.preventDefault()}>
        <textarea rows={1} value={text} onChange={e => setText(e.target.value)} placeholder="Message" aria-label="Message" />
        <div className="composer-row">
          <button type="button" className="ib" aria-label="Attach files or photos"><Plus size={20} strokeWidth={1.5} /></button>
          <button type="button" className="pill" onClick={onModel}>Thinking · {cap(thinking)}</button>
          <span className="grow" />
          <button type="button" className="ib" aria-label="Voice input"><Mic size={20} strokeWidth={1.5} /></button>
          <button type="submit" className="send" aria-label="Send" disabled={!text.trim() || !hasKey}><ArrowUp size={20} /></button>
        </div>
      </form>
    </>
  );
}
