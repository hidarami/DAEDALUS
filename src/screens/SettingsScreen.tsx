import { useState } from "react";
import { Menu, Eye, EyeOff } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { PROVIDERS, type ProviderDef } from "../providers/registry";
import { db } from "../data/db";
import { addMemory, clearMemories, deleteMemory, memoryOn, setMemoryOn, updateMemory } from "../memory/store";
import { tavilySearch } from "../search/tavily";
import { cacheSizes, clearCaches, respCacheOn, setRespCacheOn } from "../cache/response";
import { readStats, resetStats } from "../cache/stats";
import { getKey, setKey, removeKey } from "../providers/keys";
import { providerFetch } from "../providers/http";
import { getInstructions, setInstructions, getVisuals, setVisuals, type Visuals } from "../providers/prefs";
import { usePref } from "../providers/usePref";
import { fmtCost, fmtTok, monthUsage } from "../providers/usage";

type Status = { kind: "ok" | "bad" | "busy"; text: string } | null;

function KeyPanel({ p, onKeyChange }: { p: ProviderDef; onKeyChange: (id: string) => void }) {
  const [value, setValue] = useState(getKey(p.id));
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const saved = getKey(p.id) === value.trim() && value.trim() !== "";
  const save = () => { setKey(p.id, value); onKeyChange(p.id); setStatus({ kind: "ok", text: "Saved on this device." }); };
  const remove = () => { removeKey(p.id); setValue(""); onKeyChange(p.id); setStatus(null); };
  const test = async () => {
    setStatus({ kind: "busy", text: "Checking…" });
    try {
      const r = await providerFetch()(`${p.baseUrl}/models`, { headers: { Authorization: `Bearer ${value.trim()}` } });
      if (r.status === 401 || r.status === 403) return setStatus({ kind: "bad", text: `${p.name} rejected this key. Check for typos or create a new one.` });
      if (!r.ok) return setStatus({ kind: "bad", text: `${p.name} answered with status ${r.status}.` });
      const ids: string[] = ((await r.json().catch(() => ({})))?.data ?? []).map((m: { id: string }) => m.id);
      const mine = p.models.map(m => m.id), missing = mine.filter(id => ids.length && !ids.includes(id));
      setStatus({ kind: missing.length ? "bad" : "ok", text: missing.length
        ? `The key works, but ${missing.join(", ")} isn't available to it. Available: ${ids.slice(0, 8).join(", ")}.` : "The key works." });
    } catch { setStatus({ kind: "bad", text: `Couldn't reach ${p.name}. Check your connection.` }); }
  };
  return (
    <section className="panel">
      <h2 className="eyebrow">{p.name} API key</h2>
      <div className="search" style={{ height: 44, marginTop: 12 }}>
        <input type={show ? "text" : "password"} value={value} onChange={e => { setValue(e.target.value); setStatus(null); }} placeholder="Paste your API key" aria-label={`${p.name} API key`} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        <button type="button" className="ib sm" aria-label={show ? "Hide key" : "Show key"} onClick={() => setShow(s => !s)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button className="btn primary" disabled={!value.trim() || saved} onClick={save}>Save</button>
        <button className="btn" disabled={!value.trim()} onClick={test}>Test key</button>
        {getKey(p.id) && <button className="btn" onClick={remove}>Remove</button>}
      </div>
      {status && <p role="status" style={{ marginTop: 12, fontSize: 13, color: status.kind === "bad" ? "var(--danger)" : status.kind === "ok" ? "var(--ok)" : "var(--muted)" }}>{status.text}</p>}
      <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>Stays on this device. <a href={p.keyUrl} target="_blank" rel="noreferrer">Get a {p.name} key</a></p>
    </section>
  );
}

function SearchPanel({ onKeyChange }: { onKeyChange: (id: string) => void }) {
  const [value, setValue] = useState(getKey("tavily")), [show, setShow] = useState(false), [status, setStatus] = useState<Status>(null);
  const saved = getKey("tavily") === value.trim() && value.trim() !== "";
  const test = async () => {
    setStatus({ kind: "busy", text: "Searching…" });
    try { const r = await tavilySearch("test", value.trim(), undefined, 1); setStatus({ kind: "ok", text: `The key works (${r.length} result).` }); }
    catch (e) { setStatus({ kind: "bad", text: (e as Error).message.includes("fetch") ? "Couldn't reach Tavily. Check your connection." : (e as Error).message }); }
  };
  return (
    <section className="panel">
      <h2 className="eyebrow">Web search key (Tavily)</h2>
      <div className="search" style={{ height: 44, marginTop: 12 }}>
        <input type={show ? "text" : "password"} value={value} onChange={e => { setValue(e.target.value); setStatus(null); }} placeholder="tvly-…" aria-label="Tavily API key" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        <button type="button" className="ib sm" aria-label={show ? "Hide key" : "Show key"} onClick={() => setShow(x => !x)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button className="btn primary" disabled={!value.trim() || saved} onClick={() => { setKey("tavily", value); onKeyChange("tavily"); setStatus({ kind: "ok", text: "Saved on this device." }); }}>Save</button>
        <button className="btn" disabled={!value.trim()} onClick={test}>Test key</button>
        {getKey("tavily") && <button className="btn" onClick={() => { removeKey("tavily"); setValue(""); onKeyChange("tavily"); setStatus(null); }}>Remove</button>}
      </div>
      {status && <p role="status" style={{ marginTop: 12, fontSize: 13, color: status.kind === "bad" ? "var(--danger)" : status.kind === "ok" ? "var(--ok)" : "var(--muted)" }}>{status.text}</p>}
      <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>Turn on the globe in the message box to let the AI search. Each search uses your Tavily credits. <a href="https://app.tavily.com" target="_blank" rel="noreferrer">Get a free Tavily key</a></p>
    </section>
  );
}

function CachePanel() {
  const sizes = useLiveQuery(() => cacheSizes(), []) ?? { answers: 0, bytes: 0, searches: 0 };
  const [on, setOn] = useState(respCacheOn), [tick, setTick] = useState(0), u = monthUsage(), st = readStats(), rate = u.inTok ? Math.round(((u.cached ?? 0) / u.inTok) * 100) : 0;
  void tick;
  return (
    <section className="panel">
      <h2 className="eyebrow">Caching</h2>
      <p style={{ marginTop: 8 }}><b>{rate}%</b> of input tokens this month were served from the provider's cache <span className="muted">({fmtTok(u.cached ?? 0)} of {fmtTok(u.inTok)})</span></p>
      <p className="muted" style={{ fontSize: 13, margin: "4px 0 12px" }}>DeepSeek and Grok bill cached input at a fraction of the normal price. The app keeps each chat's instructions fixed and only adds to the end, so the provider can recognise the start of every request.</p>
      <div className="row" style={{ justifyContent: "space-between", padding: 0 }}><span>Reuse saved answers</span><button className="toggle" role="switch" aria-checked={on} aria-label="Reuse saved answers" onClick={() => { setOn(!on); setRespCacheOn(!on); }} /></div>
      <p className="muted" style={{ fontSize: 13, margin: "4px 0 12px" }}>An identical request (same model, same chat so far) gets its saved answer instantly, at no cost. Regenerate always asks again.</p>
      <ul className="stat-list">
        <li><span>Saved answers</span><b>{sizes.answers} · {(sizes.bytes / 1024).toFixed(0)} KB</b></li>
        <li><span>Answers reused</span><b>{st.respHits} · <span className="d-estimate">{fmtCost(st.respSavedUsd)} saved</span></b></li>
        <li><span>Saved searches</span><b>{sizes.searches} · reused {st.searchHits}×</b></li>
        <li><span>Photos not re-transcribed</span><b>{st.ocrReused}</b></li>
      </ul>
      <button className="btn" style={{ height: 36, marginTop: 12 }} onClick={async () => { await clearCaches(); resetStats(); setTick(t => t + 1); }}>Clear saved answers and searches</button>
    </section>
  );
}

function MemoryPanel() {
  const items = useLiveQuery(() => db.memories.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const [on, setOn] = useState(memoryOn), [draft, setDraft] = useState(""), [edit, setEdit] = useState<string | null>(null), [text, setText] = useState(""), [sure, setSure] = useState(false);
  return (
    <section className="panel">
      <div className="row" style={{ justifyContent: "space-between", padding: 0 }}><h2 className="eyebrow">Memory</h2>
        <button className="toggle" role="switch" aria-checked={on} aria-label="Use memory" onClick={() => { setOn(!on); setMemoryOn(!on); }} /></div>
      <p className="muted" style={{ fontSize: 13, margin: "8px 0" }}>Short facts the AI can use in every new chat. It saves one when you share something lasting or ask it to remember. Temporary chats never use or change memory.</p>
      {items.length === 0 && <p className="muted" style={{ fontSize: 13 }}>Nothing saved yet.</p>}
      {items.map(m => (
        <div key={m.id} className="mem">
          {edit === m.id ? <input className="field sm" autoFocus value={text} aria-label="Edit memory" onChange={e => setText(e.target.value)} onBlur={async () => { if (text.trim()) await updateMemory(m.id, text); setEdit(null); }} onKeyDown={e => e.key === "Enter" && e.currentTarget.blur()} />
            : <><span className="grow">{m.text}{m.source === "ai" && <small className="muted"> · saved by the AI</small>}</span>
              <button className="mem-btn" onClick={() => { setEdit(m.id); setText(m.text); }} aria-label={`Edit: ${m.text}`}>Edit</button>
              <button className="mem-btn" onClick={() => deleteMemory(m.id)} aria-label={`Delete: ${m.text}`}>Delete</button></>}
        </div>))}
      <div className="search" style={{ height: 44, marginTop: 12 }}><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Add something to remember" aria-label="Add a memory" onKeyDown={async e => { if (e.key === "Enter" && draft.trim()) { await addMemory(draft, "you"); setDraft(""); } }} /></div>
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button className="btn" style={{ height: 36 }} disabled={!draft.trim()} onClick={async () => { await addMemory(draft, "you"); setDraft(""); }}>Add</button>
        {items.length > 0 && <button className="btn" style={{ height: 36, color: "var(--danger)" }} onClick={async () => { if (!sure) return setSure(true); await clearMemories(); setSure(false); }}>{sure ? "Tap again to clear all" : "Clear all"}</button>}
      </div>
    </section>
  );
}

export function SettingsScreen({ onMenu, onKeyChange }: { onMenu: () => void; onKeyChange: (providerId: string) => void }) {
  const u = monthUsage(), [vis, setVis] = useState<Visuals>(getVisuals), [cites, setCites] = usePref("ws.cites", "show");
  const live = PROVIDERS.filter(p => p.models.length), soon = PROVIDERS.filter(p => !p.models.length).map(p => p.name).join(", ");
  return (
    <>
      <header className="topbar"><button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button></header>
      <main className="scroll">
        <div className="empty" style={{ paddingTop: 8 }}>
          <h1 className="h1">Settings</h1>
          {live.map(p => <KeyPanel key={p.id} p={p} onKeyChange={onKeyChange} />)}
          <p className="muted" style={{ fontSize: 13 }}>{soon} arrive in a later stage.</p>
          <SearchPanel onKeyChange={onKeyChange} />
          <MemoryPanel />
          <CachePanel />
          <section className="panel">
            <h2 className="eyebrow">Visuals in answers</h2>
            <div className="seg" role="radiogroup" aria-label="Visuals" style={{ marginTop: 12 }}>
              {(["rich", "simple"] as Visuals[]).map(m => <button key={m} role="radio" aria-checked={vis === m} onClick={() => { setVis(m); setVisuals(m); }}>{m === "rich" ? "Rich" : "Simple"}</button>)}</div>
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Rich lets the AI draw charts, diagrams, step-by-step explainers and calculators inside its answers. Simple keeps answers to text unless you ask for a visual. Applies to new chats.</p>
          </section>
          <section className="panel">
            <div className="row" style={{ justifyContent: "space-between", padding: 0 }}><h2 className="eyebrow">Citation numbers</h2>
              <button className="toggle" role="switch" aria-checked={cites === "show"} aria-label="Show citation numbers in answers" onClick={() => setCites(cites === "show" ? "hide" : "show")} /></div>
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Show the small numbers after sentences that came from a web source. Turn them off for a cleaner look. The Sources button under each answer still lists everything it used.</p>
          </section>
          <section className="panel">
            <h2 className="eyebrow">Custom instructions</h2>
            <textarea className="field" rows={4} defaultValue={getInstructions()} onBlur={e => setInstructions(e.target.value)} placeholder="e.g. Explain simply. Transcribe word for word when I ask." aria-label="Custom instructions" />
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Applies to new chats. A chat keeps the instructions it started with, so the provider can cache them. Saved when you leave the box.</p>
          </section>
          <section className="panel">
            <h2 className="eyebrow">Usage this month</h2>
            <p style={{ marginTop: 8 }}><span className="d-observed">{fmtTok(u.inTok)} in, {fmtTok(u.outTok)} out</span> · <span className="d-estimate">{fmtCost(u.cost)}</span></p>
            <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>Token counts come from the provider. The cost is an estimate from published prices and counts the cached tokens the provider reports.</p>
          </section>
        </div>
      </main>
    </>
  );
}
