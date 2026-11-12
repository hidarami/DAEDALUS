import { useState } from "react";
import { Menu, Eye, EyeOff } from "lucide-react";
import { PROVIDERS, type ProviderDef } from "../providers/registry";
import { getKey, setKey, removeKey } from "../providers/keys";
import { providerFetch } from "../providers/http";
import { getInstructions, setInstructions } from "../providers/prefs";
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

export function SettingsScreen({ onMenu, onKeyChange }: { onMenu: () => void; onKeyChange: (providerId: string) => void }) {
  const u = monthUsage();
  const live = PROVIDERS.filter(p => p.models.length), soon = PROVIDERS.filter(p => !p.models.length).map(p => p.name).join(", ");
  return (
    <>
      <header className="topbar"><button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button></header>
      <main className="scroll">
        <div className="empty" style={{ paddingTop: 8 }}>
          <h1 className="h1">Settings</h1>
          {live.map(p => <KeyPanel key={p.id} p={p} onKeyChange={onKeyChange} />)}
          <p className="muted" style={{ fontSize: 13 }}>{soon} arrive in a later stage.</p>
          <section className="panel">
            <h2 className="eyebrow">Custom instructions</h2>
            <textarea className="field" rows={4} defaultValue={getInstructions()} onBlur={e => setInstructions(e.target.value)} placeholder="e.g. Explain simply. Transcribe word for word when I ask." aria-label="Custom instructions" />
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Sent with every message. Saved when you leave the box.</p>
          </section>
          <section className="panel">
            <h2 className="eyebrow">Usage this month</h2>
            <p style={{ marginTop: 8 }}><span className="d-observed">{fmtTok(u.inTok)} in, {fmtTok(u.outTok)} out</span> · <span className="d-estimate">{fmtCost(u.cost)}</span></p>
            <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>Token counts come from the provider. The cost is an estimate from published prices and assumes no cache savings.</p>
          </section>
        </div>
      </main>
    </>
  );
}
