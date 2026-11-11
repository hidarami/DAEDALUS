import { useState } from "react";
import { Menu, Eye, EyeOff } from "lucide-react";
import { PROVIDERS } from "../providers/registry";
import { getKey, setKey, removeKey } from "../providers/keys";
import { providerFetch } from "../providers/http";
import { getInstructions, setInstructions } from "../providers/prefs";
import { fmtCost, fmtTok, monthUsage } from "../providers/usage";

const ds = PROVIDERS[0];
type Status = { kind: "ok" | "bad" | "busy"; text: string } | null;

export function SettingsScreen({ onMenu, onKeyChange }: { onMenu: () => void; onKeyChange: () => void }) {
  const [value, setValue] = useState(getKey(ds.id));
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const saved = getKey(ds.id) === value.trim() && value.trim() !== "";
  const u = monthUsage();

  const save = () => { setKey(ds.id, value); onKeyChange(); setStatus({ kind: "ok", text: "Saved on this device." }); };
  const remove = () => { removeKey(ds.id); setValue(""); onKeyChange(); setStatus(null); };
  const test = async () => {
    setStatus({ kind: "busy", text: "Checking…" });
    try {
      const r = await providerFetch()(`${ds.baseUrl}/models`, { headers: { Authorization: `Bearer ${value.trim()}` } });
      if (r.ok) setStatus({ kind: "ok", text: "The key works." });
      else setStatus({ kind: "bad", text: r.status === 401 ? "DeepSeek rejected this key. Check for typos or create a new one." : `DeepSeek answered with status ${r.status}.` });
    } catch { setStatus({ kind: "bad", text: "Couldn't reach DeepSeek. Check your connection." }); }
  };

  return (
    <>
      <header className="topbar"><button className="ib" aria-label="Open menu" onClick={onMenu}><Menu size={22} strokeWidth={1.5} /></button></header>
      <main className="scroll">
        <div className="empty" style={{ paddingTop: 8 }}>
          <h1 className="h1">Settings</h1>
          <section className="panel">
            <h2 className="label">API keys</h2>
            <p style={{ margin: "8px 0 12px", fontWeight: 500 }}>DeepSeek</p>
            <div className="search" style={{ height: 44 }}>
              <input type={show ? "text" : "password"} value={value} onChange={e => { setValue(e.target.value); setStatus(null); }} placeholder="Paste your API key" aria-label="DeepSeek API key" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
              <button type="button" className="ib sm" aria-label={show ? "Hide key" : "Show key"} onClick={() => setShow(s => !s)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <button className="btn primary" disabled={!value.trim() || saved} onClick={save}>Save</button>
              <button className="btn" disabled={!value.trim()} onClick={test}>Test key</button>
              {getKey(ds.id) && <button className="btn" onClick={remove}>Remove</button>}
            </div>
            {status && <p role="status" style={{ marginTop: 12, fontSize: 13, color: status.kind === "bad" ? "var(--danger)" : status.kind === "ok" ? "var(--ok)" : "var(--muted)" }}>{status.text}</p>}
            <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>Keys stay on this device. <a href={ds.keyUrl} target="_blank" rel="noreferrer">Get a DeepSeek key</a>. OpenAI, Claude, Gemini, Grok, Mistral and OpenRouter arrive in a later stage.</p>
          </section>
          <section className="panel">
            <h2 className="label">Custom instructions</h2>
            <textarea className="field" rows={4} defaultValue={getInstructions()} onBlur={e => setInstructions(e.target.value)} placeholder="e.g. Explain simply. Transcribe word for word when I ask." aria-label="Custom instructions" />
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Sent with every message. Saved when you leave the box.</p>
          </section>
          <section className="panel">
            <h2 className="label">Usage this month</h2>
            <p style={{ marginTop: 8 }}><span className="d-observed">{fmtTok(u.inTok)} in, {fmtTok(u.outTok)} out</span> · <span className="d-estimate">{fmtCost(u.cost)}</span></p>
            <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>Token counts come from DeepSeek. The cost is an estimate from published prices and assumes no cache savings.</p>
          </section>
        </div>
      </main>
    </>
  );
}
