import { useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { PROVIDERS, THINKING_LEVELS, allModels, firstUsableModel, type ModelDef, type ProviderDef, type Thinking } from "../../providers/registry";
import { getKey, setKey, removeKey } from "../../providers/keys";
import { providerFetch } from "../../providers/http";
import { tavilySearch } from "../../search/tavily";
import { useSetting } from "../../settings/prefs";
import { Group, SettingsPage } from "./parts";

type Status = { kind: "ok" | "bad" | "busy"; text: string } | null;
const LABEL: Record<Thinking, string> = { off: "Off", low: "Low", medium: "Med", high: "High", max: "Max", extended: "Ext" };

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

export function ModelsPage({ onBack, onMenu, onKeyChange }: { onBack: () => void; onMenu: () => void; onKeyChange: (id: string) => void }) {
  const [modelId, setModelId] = useSetting("defaultModel");
  const [thinking, setThinking] = useSetting("defaultThinking");
  const live = PROVIDERS.filter(p => p.models.length), soon = PROVIDERS.filter(p => !p.models.length).map(p => p.name).join(", ");
  const selected = allModels().find(m => m.id === modelId) ?? firstUsableModel(p => !!getKey(p));
  const level: Thinking = selected.thinking.includes(thinking as Thinking) ? (thinking as Thinking) : selected.default;
  const choseModel = (m: ModelDef) => { setModelId(m.id); setThinking(m.default); };
  return (
    <SettingsPage title="Models & API keys" onBack={onBack} onMenu={onMenu}>
      <Group title="Default model" note="Used when the app opens. You can still switch model per chat from the pill in the message box.">
        {allModels().map(m => {
          const ready = !!getKey(m.provider);
          return (
            <button key={m.id} className="settings-row" role="radio" aria-checked={m.id === selected.id} onClick={() => choseModel(m)}>
              <span className="grow"><span className="t">{m.name}</span><small>{PROVIDERS.find(p => p.id === m.provider)?.name} · {m.note}{ready ? "" : " · needs key"}</small></span>
              {m.id === selected.id && <Check size={18} strokeWidth={1.5} aria-hidden />}
            </button>
          );
        })}
        <div className="settings-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
          <span className="t">Thinking level</span>
          <small>Levels this model doesn't support are shown greyed out.</small>
          <div className="seg" role="radiogroup" aria-label="Thinking level">
            {THINKING_LEVELS.map(t => <button key={t} role="radio" aria-checked={t === level} disabled={!selected.thinking.includes(t)} onClick={() => setThinking(t)}>{LABEL[t]}</button>)}
          </div>
        </div>
      </Group>

      {live.map(p => <KeyPanel key={p.id} p={p} onKeyChange={onKeyChange} />)}
      <p className="settings-note">{soon} arrive in a later stage.</p>
      <SearchPanel onKeyChange={onKeyChange} />
      <p className="settings-note">Keys are kept in the app's private storage on this phone, not on any server of ours. Usage and cost for every model are under Data › Usage.</p>
    </SettingsPage>
  );
}
