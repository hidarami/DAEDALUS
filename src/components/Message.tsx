import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLiveQuery } from "dexie-react-hooks";
import { Copy, Check, RefreshCw, Pin, Pencil, ChevronRight, FileText } from "lucide-react";
import type { Msg } from "../providers/chat";
import { fmtCost, fmtTok } from "../providers/usage";
import { toPlainText } from "../chat/text";
import { db } from "../data/db";
import { KIND_LABEL, isKind, splitArtifacts, textOnly, type Seg } from "../artifacts/types";
import { KindIcon } from "../artifacts/icons";

function ArtifactCard({ id, seg, streaming, temporary, onOpen }: { id: string; seg: Extract<Seg, { t: "artifact" }>; streaming: boolean; temporary?: boolean; onOpen: (id: string) => void }) {
  const a = useLiveQuery(() => db.artifacts.get(id), [id]);
  const kind = isKind(seg.kind) ? seg.kind : null;
  const sub = temporary && !a && !streaming && seg.complete ? "Not saved in a temporary chat" : !kind ? `Can't open "${seg.kind}" yet` : a ? `${KIND_LABEL[kind]} · v${a.versions.length}${a.partial ? " · incomplete" : ""}` : streaming || !seg.complete ? `${KIND_LABEL[kind]} · writing…` : `${KIND_LABEL[kind]} · saving…`;
  return (
    <button className="artifact-card" disabled={!a} onClick={() => onOpen(id)} aria-label={`Open ${a?.title ?? seg.title}`}>
      <span className="ico">{kind ? <KindIcon kind={kind} /> : <FileText size={20} strokeWidth={1.5} />}</span>
      <span className="grow ellip"><b>{a?.title ?? seg.title}</b><small>{sub}</small></span>
      {a && <ChevronRight size={18} strokeWidth={1.5} aria-hidden />}
    </button>
  );
}

const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
interface Props { m: Msg; last: boolean; busy: boolean; onRegenerate: () => void; onPin: () => void; onKeys: () => void; onEdit: (t: string) => void; onOpenArtifact: (id: string) => void; temporary?: boolean }

export function Message({ m, last, busy, onRegenerate, onPin, onKeys, onEdit, onOpenArtifact, temporary }: Props) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false); const [draft, setDraft] = useState(m.text);
  const copy = async () => { try { await navigator.clipboard.writeText(toPlainText(textOnly(m.text))); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } };

  if (m.role === "user") return (
    <div className={"msg-user" + (editing ? " editing" : "")}>
      {editing ? (<>
        <textarea className="edit" value={draft} onChange={e => setDraft(e.target.value)} aria-label="Edit message" rows={3} />
        <div className="edit-row"><button className="btn" style={{ height: 36 }} onClick={() => { setEditing(false); setDraft(m.text); }}>Cancel</button>
          <button className="btn primary" style={{ height: 36 }} disabled={!draft.trim()} onClick={() => { setEditing(false); onEdit(draft.trim()); }}>Save and resend</button></div>
      </>) : (<>
        <p>{m.text}</p>
        {m.docs?.map(d => <span key={d.id} className="doc-chip"><FileText size={13} strokeWidth={1.5} aria-hidden />{d.title} · {d.pages}p</span>)}
        <span className="meta">{!busy && <button className="ib sm" aria-label="Edit message" onClick={() => { setDraft(m.text); setEditing(true); }}><Pencil size={14} strokeWidth={1.5} /></button>}{time(m.ts)}</span>
      </>)}
    </div>
  );
  const streaming = busy && last;
  return (
    <article className="msg-ai" aria-busy={streaming}>
      {m.text ? splitArtifacts(m.text).map((g, k) => g.t === "text"
          ? (g.text.trim() && <div key={k} className="md serif"><Markdown remarkPlugins={[remarkGfm]}>{g.text}</Markdown></div>)
          : <ArtifactCard key={k} id={`${m.id}:${g.idx}`} seg={g} streaming={streaming} temporary={temporary} onOpen={onOpenArtifact} />)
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
