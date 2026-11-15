import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLiveQuery } from "dexie-react-hooks";
import { Copy, Check, RefreshCw, Pin, Pencil, ChevronRight, FileText, Globe, Brain } from "lucide-react";
import type { Msg } from "../providers/chat";
import { fmtCost, fmtTok } from "../providers/usage";
import { useObjectUrl } from "../docs/useObjectUrl";
import { toPlainText } from "../chat/text";
import { db } from "../data/db";
import { KIND_LABEL, isKind, splitArtifacts, textOnly, type Seg } from "../artifacts/types";
import { KindIcon } from "../artifacts/icons";
import { VisualBlock } from "../artifacts/views/Inline";

function Thumb({ id }: { id: string }) {
  const row = useLiveQuery(() => db.images.get(id), [id]), url = useObjectUrl(row?.blob);
  return url ? <img className="msg-img" src={url} alt="Attached photo" /> : <span className="msg-img ph" aria-hidden />;
}
function ArtifactCard({ id, seg, streaming, temporary, onOpen }: { id: string; seg: Extract<Seg, { t: "artifact" | "visual" }>; streaming: boolean; temporary?: boolean; onOpen: (id: string) => void }) {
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
interface Props { m: Msg; last: boolean; busy: boolean; onRegenerate: () => void; onPin: () => void; onKeys: () => void; onEdit: (t: string) => void; onOpenArtifact: (id: string) => void; temporary?: boolean; onUndoMemory: (actId: string) => void; onContinue: () => void }

export function Message({ m, last, busy, onRegenerate, onPin, onKeys, onEdit, onOpenArtifact, temporary, onUndoMemory, onContinue }: Props) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false); const [draft, setDraft] = useState(m.text);
  const copy = async () => { try { await navigator.clipboard.writeText(toPlainText(textOnly(m.text))); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } };

  if (m.role === "user") return (
    <div className={"msg-user" + (editing ? " editing" : "")} data-mid={m.id}>
      {editing ? (<>
        <textarea className="edit" value={draft} onChange={e => setDraft(e.target.value)} aria-label="Edit message" rows={3} />
        <div className="edit-row"><button className="btn" style={{ height: 36 }} onClick={() => { setEditing(false); setDraft(m.text); }}>Cancel</button>
          <button className="btn primary" style={{ height: 36 }} disabled={!draft.trim()} onClick={() => { setEditing(false); onEdit(draft.trim()); }}>Save and resend</button></div>
      </>) : (<>
        {m.imgs?.length ? <div className="msg-imgs">{m.imgs.map(i => <Thumb key={i} id={i} />)}</div> : null}
        <p>{m.text}</p>
        {m.docs?.map(d => <span key={d.id} className="doc-chip"><FileText size={13} strokeWidth={1.5} aria-hidden />{d.title} · {d.pages}p</span>)}
        <span className="meta">{!busy && <button className="ib sm" aria-label="Edit message" onClick={() => { setDraft(m.text); setEditing(true); }}><Pencil size={14} strokeWidth={1.5} /></button>}{time(m.ts)}</span>
      </>)}
    </div>
  );
  const streaming = busy && last, nSrc = m.sources?.length ?? 0, [hot, setHot] = useState<number | null>(null);
  const withCites = (t: string) => (nSrc ? t.replace(/\[(\d{1,2})\](?!\()/g, (x, d) => (Number(d) >= 1 && Number(d) <= nSrc ? `[${d}](#cite-${d})` : x)) : t);
  const link = ({ href, children }: { href?: string; children?: React.ReactNode }) => href?.startsWith("#cite-")
    ? <button className="cite" aria-label={`Source ${href.slice(6)}`} onClick={() => setHot(Number(href.slice(6)))}>{children}</button>
    : <a href={href} target="_blank" rel="noreferrer">{children}</a>;
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  return (
    <article className="msg-ai" aria-busy={streaming} data-mid={m.id}>
      {m.activity?.map(a => (
        <p key={a.id} className={`activity ${a.status}`} role="status">
          {a.kind === "search" ? <Globe size={14} strokeWidth={1.5} aria-hidden /> : <Brain size={14} strokeWidth={1.5} aria-hidden />}
          <span>{a.kind === "search" ? (a.status === "running" ? `Searching the web for “${a.text}”…` : a.status === "error" ? `Search failed: ${a.text}` : `Searched the web: “${a.text}” · ${a.n} ${a.n === 1 ? "source" : "sources"}${a.cached ? " · saved result" : ""}`)
            : a.undone ? "Removed from memory" : `Saved to memory: “${a.text}”`}</span>
          {a.kind === "memory" && !a.undone && !busy && <button onClick={() => onUndoMemory(a.id)}>Undo</button>}
        </p>))}
      {m.text ? splitArtifacts(m.text).map((g, k) => g.t === "text"
          ? (g.text.trim() && <div key={k} className="md serif"><Markdown remarkPlugins={[remarkGfm]} components={{ a: link }}>{withCites(g.text)}</Markdown></div>)
          : g.t === "visual" ? <VisualBlock key={k} id={`${m.id}:v${g.idx}`} kind={g.kind} title={g.title} content={g.content} complete={g.complete} onOpenArtifact={onOpenArtifact} />
          : <ArtifactCard key={k} id={`${m.id}:${g.idx}`} seg={g} streaming={streaming} temporary={temporary} onOpen={onOpenArtifact} />)
        : !m.error && <p className="muted">Thinking…</p>}
      {nSrc > 0 && <details className="sources" open={hot !== null}><summary>Sources · {nSrc}</summary>
        <ol>{m.sources!.map(x => <li key={x.n} className={hot === x.n ? "hot" : ""}><a href={x.url} target="_blank" rel="noreferrer">{x.title}</a><small>{host(x.url)}</small></li>)}</ol></details>}
      {m.error && (
        <div className="notice" role="alert"><div><strong>{m.error.text}</strong>
          <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
            {m.error.needsKey && <button className="btn" style={{ height: 36 }} onClick={onKeys}>Open settings</button>}
            <button className="btn" style={{ height: 36 }} onClick={onRegenerate}>Retry</button>
          </div></div></div>
      )}
      {!streaming && last && m.text && (m.finish === "length" || m.finish === "stopped") && (
        <div className="notice" role="status"><div><strong>{m.finish === "length" ? "The reply hit the length limit and was cut off." : "The reply stopped before it finished."}</strong>
          <div style={{ marginTop: 8 }}><button className="btn primary" style={{ height: 36 }} onClick={onContinue}>Continue</button></div></div></div>)}
      {!streaming && m.text && (
        <div className="actions">
          <button className="ib sm" aria-label="Copy without formatting" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} strokeWidth={1.5} />}</button>
          {last && <button className="ib sm" aria-label="Regenerate" onClick={onRegenerate}><RefreshCw size={16} strokeWidth={1.5} /></button>}
          <button className="ib sm" aria-label={m.pinned ? "Unpin message" : "Pin message"} aria-pressed={!!m.pinned} onClick={onPin}><Pin size={16} strokeWidth={1.5} fill={m.pinned ? "currentColor" : "none"} /></button>
          <span className="meta">{time(m.ts)}{m.model ? ` · ${m.model}` : ""}
            {m.cached ? <> · <span className="d-source" title="An identical request was answered before, so nothing was sent to the provider">Saved answer, no cost</span></>
              : m.usage && <> · <span className="d-observed">{fmtTok(m.usage.inTok)} in{m.usage.cached ? ` (${Math.round((m.usage.cached / Math.max(m.usage.inTok, 1)) * 100)}% cached)` : ""}, {fmtTok(m.usage.outTok)} out</span> · <span className="d-estimate">{fmtCost(m.usage.cost)}</span></>}</span>
        </div>
      )}
    </article>
  );
}
