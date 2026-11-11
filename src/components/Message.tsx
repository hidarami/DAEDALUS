import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Copy, Check, RefreshCw, Pin } from "lucide-react";
import type { Msg } from "../providers/chat";
import { fmtCost, fmtTok } from "../providers/usage";
import { toPlainText } from "../chat/text";

const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
interface Props { m: Msg; last: boolean; busy: boolean; onRegenerate: () => void; onPin: () => void; onKeys: () => void }

export function Message({ m, last, busy, onRegenerate, onPin, onKeys }: Props) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(toPlainText(m.text)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } };

  if (m.role === "user") return (
    <div className="msg-user"><p>{m.text}</p><span className="meta">{time(m.ts)}</span></div>
  );
  const streaming = busy && last;
  return (
    <article className="msg-ai" aria-busy={streaming}>
      {m.text ? <div className="md serif"><Markdown remarkPlugins={[remarkGfm]}>{m.text}</Markdown></div>
        : !m.error && <p className="muted">Thinking…</p>}
      {m.error && (
        <div className="notice" role="alert"><div><strong>{m.error.text}</strong>
          <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
            {m.error.needsKey && <button className="btn" style={{ height: 36 }} onClick={onKeys}>Open settings</button>}
            <button className="btn" style={{ height: 36 }} onClick={onRegenerate}>Retry</button>
          </div></div></div>
      )}
      {!streaming && m.text && (
        <div className="actions">
          <button className="ib sm" aria-label="Copy without formatting" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} strokeWidth={1.5} />}</button>
          {last && <button className="ib sm" aria-label="Regenerate" onClick={onRegenerate}><RefreshCw size={16} strokeWidth={1.5} /></button>}
          <button className="ib sm" aria-label={m.pinned ? "Unpin message" : "Pin message"} aria-pressed={!!m.pinned} onClick={onPin}><Pin size={16} strokeWidth={1.5} fill={m.pinned ? "currentColor" : "none"} /></button>
          <span className="meta">{time(m.ts)}{m.model ? ` · ${m.model}` : ""}
            {m.usage && <> · <span className="d-observed">{fmtTok(m.usage.inTok)} in, {fmtTok(m.usage.outTok)} out</span> · <span className="d-estimate">{fmtCost(m.usage.cost)}</span></>}</span>
        </div>
      )}
    </article>
  );
}
