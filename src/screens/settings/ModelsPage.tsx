import { useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { PROVIDERS, THINKING_LEVELS, allModels, firstUsableModel, type ModelDef, type ProviderDef, type Thinking } from "../../providers/registry";
import { getKey, setKey, removeKey } from "../../providers/keys";
import { providerFetch } from "../../providers/http";
import { tavilySearch, TavilyError } from "../../search/tavily";
import { clearSearchExhausted, searchKeyInfo } from "../../search/key";
import { useSetting } from "../../settings/prefs";
import { Disclosure } from "../../components/Disclosure";
import { Group, SettingsPage } from "./parts";

type Status = { kind: "ok" | "bad" | "busy"; text: string } | null;
const LABEL: Record<Thinking, string> = { off: "Off", low: "Low", medium: "Med", high: "High", max: "Max", extended: "Ext" };
const statusColor = (k: Status) => (k?.kind === "bad" ? "var(--danger)" : k?.kind === "ok" ? "var(--ok)" : "var(--muted)");

/** One provider, collapsed until opened. The key is saved when the field is left; there is no Save button. */
function ProviderPanel({ p, open, onOpenChange, onKeyChange }: {
  p: ProviderDef; open: boolean; onOpenChange: (v: boolean) => void; onKeyChange: (id: string) => void;
}) {
  const [value, setValue] = useState(getKey(p.id)), [show, setShow] = useState(false), [status, setStatus] = useState<Status>(null);
  const save = () => {
    const next = value.trim();
    if (next === getKey(p.id)) return;
    if (next) setKey(p.id, next); else removeKey(p.id);
    onKeyChange(p.id);
    setStatus({ kind: "ok", text: next ? "Saved on this device." : "Key removed. The shared key applies if there is one." });
  };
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
    <Disclosure open={open} onOpenChange={onOpenChange}
      label={p.name} hint={getKey(p.id) ? "Connected" : "Needs a key"}>
      <div className="search" style={{ height: 44 }}>
        <input type={show ? "text" : "password"} value={value} onChange={e => { setValue(e.target.value); setStatus(null); }}
          onBlur={save} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
          placeholder="Paste your API key" aria-label={`${p.name} API key`} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        <button type="button" className="ib sm" aria-label={show ? "Hide key" : "Show key"} onClick={() => setShow(s => !s)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
      </div>
      <div className="row-gap" style={{ marginTop: 8, justifyContent: "flex-end" }}>
        {value.trim() && <button type="button" className="mem-btn" onClick={test}>Test key</button>}
        {getKey(p.id) && <button type="button" className="mem-btn" onClick={() => { removeKey(p.id); setValue(""); onKeyChange(p.id); setStatus({ kind: "ok", text: "Key removed." }); }}>Remove</button>}
      </div>
      {status && <p role="status" style={{ marginTop: 8, fontSize: 13, color: statusColor(status) }}>{status.text}</p>}
      <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>Saved when you leave the field. Stays on this device. <a href={p.keyUrl} target="_blank" rel="noreferrer">Get a {p.name} key</a></p>
    </Disclosure>
  );
}

/** Own key first, shared build key as fallback. The shared key is never shown. */
function SearchPanel({ onKeyChange }: { onKeyChange: (id: string) => void }) {
  const info = searchKeyInfo();
  const [value, setValue] = useState(getKey("tavily")), [show, setShow] = useState(false), [status, setStatus] = useState<Status>(null);
  const save = () => {
    const next = value.trim();
    if (next === getKey("tavily")) return;
    if (next) setKey("tavily", next); else removeKey("tavily");
    clearSearchExhausted(); onKeyChange("tavily");
    setStatus({ kind: "ok", text: next ? "Saved on this device. It is used before the shared key." : "Key removed." });
  };
  const test = async () => {
    const candidate = value.trim() || info.key;
    setStatus({ kind: "busy", text: "Searching…" });
    try { const r = await tavilySearch("test", candidate, undefined, 1); clearSearchExhausted(); setStatus({ kind: "ok", text: `The key works (${r.length} result).` }); }
    catch (e) {
      const kind = e instanceof TavilyError ? e.kind : "other";
      setStatus({ kind: "bad", text: kind === "credits"
        ? (info.source === "shared" ? "The shared search credits are used up. Add your own key to continue." : "This key's credits are used up.")
        : (e as Error).message });
    }
  };
  const sourceText = info.source === "own" ? "Using your own Tavily key." : info.source === "shared" ? "Using the shared search key. Add your own to use your own credits." : "No search key is available in this build.";
  return (
    <section className="panel">
      <h2 className="eyebrow">Web search key (Tavily)</h2>
      <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>{sourceText}</p>
      <div className="search" style={{ height: 44, marginTop: 12 }}>
        <input type={show ? "text" : "password"} value={value} onChange={e => { setValue(e.target.value); setStatus(null); }}
          onBlur={save} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
          placeholder="tvly-…" aria-label="Tavily API key" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        <button type="button" className="ib sm" aria-label={show ? "Hide key" : "Show key"} onClick={() => setShow(x => !x)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
      </div>
      <div className="row-gap" style={{ marginTop: 8, justifyContent: "flex-end" }}>
        {info.key && <button type="button" className="mem-btn" onClick={test}>Test</button>}
        {getKey("tavily") && <button type="button" className="mem-btn" onClick={() => { removeKey("tavily"); setValue(""); clearSearchExhausted(); onKeyChange("tavily"); setStatus({ kind: "ok", text: "Key removed." }); }}>Remove</button>}
      </div>
      {status && <p role="status" style={{ marginTop: 8, fontSize: 13, color: statusColor(status) }}>{status.text}</p>}
      <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>Saved when you leave the field. Your key is used first; the shared key is only the fallback. Turn on the globe in the message box to search. <a href="https://app.tavily.com" target="_blank" rel="noreferrer">Get a free Tavily key</a></p>
    </section>
  );
}

export function ModelsPage({ onBack, onMenu, onKeyChange }: { onBack: () => void; onMenu: () => void; onKeyChange: (id: string) => void }) {
  const [modelId, setModelId] = useSetting("defaultModel");
  const [thinking, setThinking] = useSetting("defaultThinking");
  const [openKey, setOpenKey] = useState<string | null>(null);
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

      <Group title="Provider keys" note="Keys stay on this device. Open one provider to add or test its key.">
        <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%", padding: 8 }}>
          {live.map(p => <ProviderPanel key={p.id} p={p} open={openKey === p.id} onOpenChange={v => setOpenKey(v ? p.id : null)} onKeyChange={onKeyChange} />)}
        </div>
      </Group>
      <p className="settings-note">{soon} arrive in a later stage.</p>

      <SearchPanel onKeyChange={onKeyChange} />
      <p className="settings-note">Usage and cost for every model are under Data › Usage.</p>
    </SettingsPage>
  );
}
