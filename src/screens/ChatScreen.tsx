import { useEffect, useRef, useState } from "react";
import { Menu, Ghost, MoreHorizontal, Plus, Mic, ArrowUp, Square, KeyRound, X, FileText, Globe, MessageSquare } from "lucide-react";
import { providerName, shortName } from "../providers/registry";
import type { ModelDef, Thinking } from "../providers/registry";
import type { DocRef, Msg } from "../providers/chat";
import { DocPicker } from "../components/DocPicker";
import { AttachSheet } from "../components/AttachSheet";
import { db, uid, type Chat } from "../data/db";
import { ChatDropdown, ChatDialog, type Step } from "../components/ChatMenus";
import { prepareImage } from "../docs/images";
import { blobHash } from "../cache/hash";
import { useObjectUrl } from "../docs/useObjectUrl";
import { useLiveQuery } from "dexie-react-hooks";
import { Message } from "../components/Message";
import { Disclosure } from "../components/Disclosure";
import { usePref } from "../providers/usePref";
import { searchKeyInfo } from "../search/key";

interface Props {
  model: ModelDef; thinking: Thinking; temporary: boolean; hasKey: boolean; name?: string; compacting?: boolean;
  msgs: Msg[]; busy: boolean; focusMsg?: string | null; onFocused?: () => void; send: (t: string, docs?: DocRef[], imgs?: string[]) => void; continueGen: () => void; projectName?: string; stop: () => void; regenerate: () => void; edit: (id: string, t: string) => void; togglePin: (id: string) => void;
  onMenu: () => void; onModel: () => void; onKeys: () => void;
  search: boolean; onSearch: (v: boolean) => void; searchReady: boolean; undoMemory: (msgId: string, actId: string) => void;
  title: string; chatRow?: Chat; onGhost: () => void; onAdopt: () => void; onDiscard: () => void; onToast: (m: string) => void; onDeleted: (id: string) => void; onMoved: (id: string) => void; onOpenChat: (id: string) => void;
  onOpenArtifact: (id: string) => void; seed: { docs: DocRef[]; text: string } | null; onSeedUsed: () => void;
}
const STARTERS = ["Explain photosynthesis simply", "Make a study plan for a week", "Quiz me on the Cold War"];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function PhotoChip({ id, onRemove }: { id: string; onRemove: () => void }) {
  const row = useLiveQuery(() => db.images.get(id), [id]), url = useObjectUrl(row?.blob);
  return <span className="photo-chip">{url && <img src={url} alt="Attached photo" />}<button aria-label="Remove photo" onClick={onRemove}><X size={13} /></button></span>;
}
export function ChatScreen(p: Props) {
  const [text, setText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false), [step, setStep] = useState<Step | null>(null);
  const home = useLiveQuery(() => db.chats.filter(c => !!c.home).toArray(), []) ?? [];
  const [att, setAtt] = useState<DocRef[]>([]); const [picker, setPicker] = useState(false), [sheet, setSheet] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]), unsent = useRef<string[]>([]), [photoErr, setPhotoErr] = useState("");
  const lib = useRef<HTMLInputElement>(null), cam = useRef<HTMLInputElement>(null);
  const [exhausted] = usePref("ws.tavily.exhausted", "");
  unsent.current = photos;
  useEffect(() => () => { void db.images.bulkDelete(unsent.current); }, []);  // photos picked but never sent don't pile up
  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return; setPhotoErr("");
    for (const f of Array.from(files).slice(0, 6 - photos.length)) {
      try { const img = await prepareImage(f, true), hash = await blobHash(img.blob), id = uid(); await db.images.add({ id, hash, ...img }); setPhotos(x => [...x, id]); }
      catch { setPhotoErr("One photo couldn't be read."); }
    }
    if (lib.current) lib.current.value = ""; if (cam.current) cam.current.value = "";
  };
  const noVision = photos.length > 0 && !p.model.vision;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (p.seed) { setAtt(p.seed.docs); setText(p.seed.text); p.onSeedUsed(); } }, [p.seed]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [p.msgs]);
  useEffect(() => { // jump to a pinned message opened from the Library
    if (!p.focusMsg) return;
    const el = document.querySelector<HTMLElement>(`[data-mid="${p.focusMsg}"]`);
    if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1800); p.onFocused?.(); }
  }, [p.focusMsg, p.msgs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const empty = p.msgs.length === 0;
  const submit = () => { const t = text.trim(); if (!t || !p.hasKey || p.busy || noVision) return; p.send(t, att, photos); unsent.current = []; setText(""); setAtt([]); setPhotos([]); };

  return (
    <>
      <header className="topbar">
        <button className="ib" aria-label="Open menu" onClick={p.onMenu}><Menu size={22} strokeWidth={1.5} /></button>
        <span className={"chat-title" + (empty && !p.temporary ? " muted" : "")} role="heading" aria-level={1}>{p.title}</span>
        {empty
          ? <button className="ib" aria-label="Temporary chat" aria-pressed={p.temporary} onClick={p.onGhost} style={p.temporary ? { color: "var(--accent)", background: "var(--accent-soft)" } : undefined}><Ghost size={22} strokeWidth={1.5} /></button>
          : <button className="ib" aria-label="Chat options" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><MoreHorizontal size={22} strokeWidth={1.5} /></button>}
      </header>
      {p.projectName && <p className="proj-line">Project: {p.projectName}</p>}
      <main className="scroll">
        {empty ? (
          <div className="empty">
            <h1 className="h1">{p.temporary ? "Temporary chat" : p.name ? `What are we studying today, ${p.name}?` : "What are we studying today?"}</h1>
            <p className="serif muted">{p.temporary ? "Nothing here is saved to history or memory, and the chat disappears when you leave it." : "Ask a question or start from an idea."}</p>
            {!p.hasKey && (
              <div className="notice" role="status">
                <KeyRound size={18} strokeWidth={1.5} aria-hidden style={{ marginTop: 2, flexShrink: 0 }} />
                <div><strong>Connect {providerName(p.model.provider)} to start</strong><span className="muted">Add your API key. It stays on this device.</span>
                  <div style={{ marginTop: 8 }}><button className="btn" style={{ height: 36 }} onClick={p.onKeys}>Add API key</button></div></div>
              </div>
            )}
            <div className="chips">{STARTERS.map(s => <button key={s} className="chip" onClick={() => setText(s)}>{s}</button>)}</div>
            {!p.temporary && home.length > 0 && <section aria-label="Home"><h2 className="eyebrow" style={{ marginBottom: 8 }}>Home</h2>
              <div className="home-list">{home.map(c => <button key={c.id} className="card-row" style={{ width: "100%", textAlign: "left" }} onClick={() => p.onOpenChat(c.id)}><span className="ico-s"><MessageSquare size={18} strokeWidth={1.5} aria-hidden /></span><span className="grow ellip" style={{ fontWeight: 500 }}>{c.title}</span></button>)}</div></section>}
          </div>
        ) : (
          <div className="msgs">
            {p.chatRow?.summary && <Disclosure label="Earlier turns summarized" hint="to save cost · tap to read"><p className="reasoning">{p.chatRow.summary}</p></Disclosure>}
            {p.compacting && <p className="muted" role="status" style={{ fontSize: 13 }}>Summarizing earlier turns…</p>}
            {p.msgs.map(m => <Message key={m.id} m={m} last={m === p.msgs[p.msgs.length - 1]} busy={p.busy}
              onRegenerate={p.regenerate} onPin={() => p.togglePin(m.id)} onEdit={t => p.edit(m.id, t)} onOpenArtifact={p.onOpenArtifact} temporary={p.temporary} onUndoMemory={a => p.undoMemory(m.id, a)} onContinue={p.continueGen} onKeys={p.onKeys} />)}
            <div ref={end} />
          </div>
        )}
      </main>
      {p.search && !p.searchReady && <p className="muted" role="status" style={{ fontSize: 13, margin: "0 16px 8px" }}>Web search needs a Tavily key. <button style={{ color: "var(--accent)", textDecoration: "underline" }} onClick={p.onKeys}>Add it in Settings</button></p>}
      {p.search && p.searchReady && exhausted === "1" && searchKeyInfo().source === "shared" && <p className="muted" role="status" style={{ fontSize: 13, margin: "0 16px 8px" }}>The shared search credits are used up. <button style={{ color: "var(--accent)", textDecoration: "underline" }} onClick={p.onKeys}>Add your own Tavily key</button> to keep searching.</p>}
      <form className="composer" onSubmit={e => { e.preventDefault(); submit(); }}>
        {photos.length > 0 && <div className="att-chips">{photos.map(id => <PhotoChip key={id} id={id} onRemove={() => { setPhotos(x => x.filter(y => y !== id)); void db.images.delete(id); }} />)}</div>}
        {(noVision || photoErr) && <p role="alert" style={{ color: "var(--danger)", fontSize: 12, padding: "0 4px 6px" }}>{noVision ? `${p.model.name} can't see photos. Switch to a model that can, or remove them.` : photoErr}</p>}
        {att.length > 0 && <div className="att-chips">{att.map(d => <span key={d.id} className="doc-chip"><FileText size={13} strokeWidth={1.5} aria-hidden />{d.title} · {d.pages}p<button aria-label={`Remove ${d.title}`} onClick={() => setAtt(a => a.filter(x => x.id !== d.id))}><X size={13} /></button></span>)}</div>}
        <textarea rows={1} value={text} onChange={e => setText(e.target.value)} placeholder="Message" aria-label="Message" />
        <div className="composer-row">
          <button type="button" className="ib" aria-label="Attach" onClick={() => setSheet(true)}><Plus size={20} strokeWidth={1.5} /></button>
          <button type="button" className="pill" onClick={p.onModel} aria-label="Choose model and thinking">{shortName(p.model)} · {cap(p.thinking)}</button>
          <span className="grow" />
          <button type="button" className="ib" aria-label="Web search" aria-pressed={p.search} onClick={() => p.onSearch(!p.search)} style={p.search ? { color: "var(--accent)", background: "var(--accent-soft)" } : undefined}><Globe size={20} strokeWidth={1.5} /></button>
          <button type="button" className="ib" aria-label="Voice input (not built yet)" disabled><Mic size={20} strokeWidth={1.5} /></button>
          {p.busy
            ? <button type="button" className="send" aria-label="Stop generating" onClick={p.stop}><Square size={16} fill="currentColor" /></button>
            : <button type="submit" className="send" aria-label="Send" disabled={!text.trim() || !p.hasKey || noVision}><ArrowUp size={20} /></button>}
        </div>
      </form>
      {menuOpen && <ChatDropdown chat={p.chatRow} temp={p.temporary || !p.chatRow} msgs={p.msgs} title={p.title} onClose={() => setMenuOpen(false)} onStep={x => { setMenuOpen(false); setStep(x); }} onToast={p.onToast} onAdopt={p.onAdopt} onDiscard={p.onDiscard} />}
      {step && p.chatRow && <ChatDialog chat={p.chatRow} start={step} onClose={() => setStep(null)} onDeleted={p.onDeleted} onMoved={p.onMoved} onToast={p.onToast} />}
      <input ref={lib} type="file" accept="image/*" multiple hidden data-testid="photo-input" onChange={e => addPhotos(e.target.files)} />
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={e => addPhotos(e.target.files)} />
      {sheet && <AttachSheet vision={p.model.vision} model={p.model.name} onClose={() => setSheet(false)} onDocs={() => { setSheet(false); setPicker(true); }} onPhotos={() => { setSheet(false); lib.current?.click(); }} onCamera={() => { setSheet(false); cam.current?.click(); }} />}
      {picker && <DocPicker chosen={att} onDone={d => { setAtt(d); setPicker(false); }} onClose={() => setPicker(false)} />}
    </>
  );
}
