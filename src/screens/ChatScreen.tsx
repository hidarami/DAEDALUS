import { useEffect, useRef, useState } from "react";
import { Menu, ChevronDown, Bookmark, Plus, Mic, ArrowUp, Square, KeyRound, X, FileText, Globe } from "lucide-react";
import { providerName } from "../providers/registry";
import type { ModelDef, Thinking } from "../providers/registry";
import type { DocRef, Msg } from "../providers/chat";
import { DocPicker } from "../components/DocPicker";
import { Message } from "../components/Message";

interface Props {
  model: ModelDef; thinking: Thinking; temporary: boolean; hasKey: boolean;
  msgs: Msg[]; busy: boolean; send: (t: string, docs?: DocRef[]) => void; stop: () => void; regenerate: () => void; edit: (id: string, t: string) => void; togglePin: (id: string) => void;
  onMenu: () => void; onModel: () => void; onKeys: () => void;
  search: boolean; onSearch: (v: boolean) => void; searchReady: boolean; undoMemory: (msgId: string, actId: string) => void;
  onOpenArtifact: (id: string) => void; seed: { docs: DocRef[]; text: string } | null; onSeedUsed: () => void;
}
const STARTERS = ["Explain photosynthesis simply", "Make a study plan for a week", "Quiz me on the Cold War"];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function ChatScreen(p: Props) {
  const [text, setText] = useState("");
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [att, setAtt] = useState<DocRef[]>([]); const [picker, setPicker] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (p.seed) { setAtt(p.seed.docs); setText(p.seed.text); p.onSeedUsed(); } }, [p.seed]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [p.msgs]);
  const shown = onlyPinned ? p.msgs.filter(m => m.pinned) : p.msgs;
  const submit = () => { const t = text.trim(); if (!t || !p.hasKey || p.busy) return; p.send(t, att); setText(""); setAtt([]); };

  return (
    <>
      <header className="topbar">
        <button className="ib" aria-label="Open menu" onClick={p.onMenu}><Menu size={22} strokeWidth={1.5} /></button>
        <button className="pill" onClick={p.onModel} aria-label="Choose model and thinking">{p.model.name}<ChevronDown size={14} aria-hidden /></button>
        <button className="ib" aria-label="Show pinned messages only" aria-pressed={onlyPinned} onClick={() => setOnlyPinned(v => !v)}><Bookmark size={20} strokeWidth={1.5} fill={onlyPinned ? "currentColor" : "none"} /></button>
      </header>
      <main className="scroll">
        {p.msgs.length === 0 ? (
          <div className="empty">
            <h1 className="h1">{p.temporary ? "Temporary chat" : "What are we studying today?"}</h1>
            <p className="serif muted">{p.temporary ? "Nothing here is saved to history or memory." : "Ask a question or start from an idea."}</p>
            {!p.hasKey && (
              <div className="notice" role="status">
                <KeyRound size={18} strokeWidth={1.5} aria-hidden style={{ marginTop: 2, flexShrink: 0 }} />
                <div><strong>Connect {providerName(p.model.provider)} to start</strong><span className="muted">Add your API key. It stays on this device.</span>
                  <div style={{ marginTop: 8 }}><button className="btn" style={{ height: 36 }} onClick={p.onKeys}>Add API key</button></div></div>
              </div>
            )}
            <div className="chips">{STARTERS.map(s => <button key={s} className="chip" onClick={() => setText(s)}>{s}</button>)}</div>
          </div>
        ) : (
          <div className="msgs">
            {onlyPinned && shown.length === 0 && <p className="faint">No pinned messages in this chat.</p>}
            {shown.map(m => <Message key={m.id} m={m} last={m === p.msgs[p.msgs.length - 1]} busy={p.busy}
              onRegenerate={p.regenerate} onPin={() => p.togglePin(m.id)} onEdit={t => p.edit(m.id, t)} onOpenArtifact={p.onOpenArtifact} temporary={p.temporary} onUndoMemory={a => p.undoMemory(m.id, a)} onKeys={p.onKeys} />)}
            <div ref={end} />
          </div>
        )}
      </main>
      {p.search && !p.searchReady && <p className="muted" role="status" style={{ fontSize: 13, margin: "0 16px 8px" }}>Web search needs a Tavily key. <button style={{ color: "var(--accent)", textDecoration: "underline" }} onClick={p.onKeys}>Add it in Settings</button></p>}
      <form className="composer" onSubmit={e => { e.preventDefault(); submit(); }}>
        {att.length > 0 && <div className="att-chips">{att.map(d => <span key={d.id} className="doc-chip"><FileText size={13} strokeWidth={1.5} aria-hidden />{d.title} · {d.pages}p<button aria-label={`Remove ${d.title}`} onClick={() => setAtt(a => a.filter(x => x.id !== d.id))}><X size={13} /></button></span>)}</div>}
        <textarea rows={1} value={text} onChange={e => setText(e.target.value)} placeholder="Message" aria-label="Message" />
        <div className="composer-row">
          <button type="button" className="ib" aria-label="Attach documents" onClick={() => setPicker(true)}><Plus size={20} strokeWidth={1.5} /></button>
          <button type="button" className="pill" onClick={p.onModel}>Thinking · {cap(p.thinking)}</button>
          <span className="grow" />
          <button type="button" className="ib" aria-label="Web search" aria-pressed={p.search} onClick={() => p.onSearch(!p.search)} style={p.search ? { color: "var(--accent)", background: "var(--accent-soft)" } : undefined}><Globe size={20} strokeWidth={1.5} /></button>
          <button type="button" className="ib" aria-label="Voice input (not built yet)" disabled><Mic size={20} strokeWidth={1.5} /></button>
          {p.busy
            ? <button type="button" className="send" aria-label="Stop generating" onClick={p.stop}><Square size={16} fill="currentColor" /></button>
            : <button type="submit" className="send" aria-label="Send" disabled={!text.trim() || !p.hasKey}><ArrowUp size={20} /></button>}
        </div>
      </form>
      {picker && <DocPicker chosen={att} onDone={d => { setAtt(d); setPicker(false); }} onClose={() => setPicker(false)} />}
    </>
  );
}
