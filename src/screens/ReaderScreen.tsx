import { Fragment, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Search, Bookmark, X, Image as ImageIcon, FilePlus2 } from "lucide-react";
import { db, type Page } from "../data/db";
import { useObjectUrl } from "../docs/useObjectUrl";
import { CreateSheet } from "../components/CreateSheet";
import type { DocRef } from "../providers/chat";

const getFs = () => { try { return Number(localStorage.getItem("ws.fs")) || 18; } catch { return 18; } };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** OCR text reflowed into paragraphs: line wraps joined, hyphenated words repaired. */
const paragraphs = (t: string) => t.replace(/-\n(?=[a-z])/g, "").split(/\n{2,}/).map(p => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
function Mark({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  return <>{text.split(new RegExp(`(${esc(q)})`, "gi")).map((s, i) => (i % 2 ? <mark key={i}>{s}</mark> : <Fragment key={i}>{s}</Fragment>))}</>;
}

export function ReaderScreen({ docId, start, onBack, onBatch, onTransform }: { docId: string; start?: number; onBack: () => void; onBatch: () => void; onTransform: (prompt: string | null, doc: DocRef) => void }) {
  const doc = useLiveQuery(() => db.docs.get(docId), [docId]);
  const pages = useLiveQuery(() => db.pages.where("docId").equals(docId).sortBy("order"), [docId]) ?? [];
  const [idx, setIdx] = useState(start ?? 0);
  const [fs, setFs] = useState(getFs);
  const [photo, setPhoto] = useState(false), [full, setFull] = useState(false);
  const [searching, setSearching] = useState(false), [q, setQ] = useState("");
  const [marks, setMarks] = useState(false), [create, setCreate] = useState(false);
  const touch = useRef(0);
  const n = pages.length, i = Math.min(idx, Math.max(n - 1, 0)), p: Page | undefined = pages[i];
  const url = useObjectUrl(p?.blob);
  const setSize = (d: number) => { const v = Math.min(30, Math.max(14, fs + d)); setFs(v); try { localStorage.setItem("ws.fs", String(v)); } catch { /* ignore */ } };
  const go = (k: number) => setIdx(Math.min(n - 1, Math.max(0, k)));
  const term = q.trim();
  const hits = useMemo(() => {
    if (term.length < 2) return [];
    const re = new RegExp(esc(term), "i");
    return pages.flatMap((pg, k) => { const m = pg.text && re.exec(pg.text); return m ? [{ k, snip: pg.text!.slice(Math.max(0, m.index - 35), m.index + term.length + 45).replace(/\s+/g, " ") }] : []; });
  }, [pages, term]);
  const low = p?.status === "done" && (p.conf ?? 100) < 80;

  return (
    <>
      <header className="topbar">
        <button className="ib" aria-label="Back" onClick={onBack}><ChevronLeft size={22} strokeWidth={1.5} /></button>
        <div style={{ textAlign: "center", minWidth: 0 }}><div className="ellip" style={{ fontWeight: 500, fontSize: 15 }}>{doc?.title}</div><div className="muted" style={{ fontSize: 12 }}>Page {n ? i + 1 : 0} of {n}</div></div>
        <span style={{ display: "flex" }}>
          <button className="ib" aria-label="Create from this document" onClick={() => setCreate(true)}><FilePlus2 size={20} strokeWidth={1.5} /></button>
          <button className="ib" aria-label="Bookmarks" onClick={() => setMarks(true)}><Bookmark size={20} strokeWidth={1.5} /></button>
          <button className="ib" aria-label="Search in document" aria-pressed={searching} onClick={() => setSearching(s => !s)}><Search size={20} strokeWidth={1.5} /></button>
        </span>
      </header>
      {searching && (
        <div style={{ padding: "0 16px 8px" }}>
          <label className="search"><Search size={16} aria-hidden /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search this document" aria-label="Search this document" />
            {q && <button className="ib sm" aria-label="Clear search" onClick={() => setQ("")}><X size={16} /></button>}</label>
          {term.length >= 2 && <div className="hits" role="list">
            <p className="muted" style={{ fontSize: 12, padding: "6px 4px" }}>{hits.length ? `${hits.length} ${hits.length === 1 ? "page" : "pages"}` : "No matches"}</p>
            {hits.slice(0, 30).map(h => <button key={h.k} role="listitem" className="row" onClick={() => { go(h.k); setSearching(false); }}><b style={{ flexShrink: 0 }}>p. {h.k + 1}</b><span className="ellip muted" style={{ fontSize: 13 }}>{h.snip}</span></button>)}
          </div>}
        </div>
      )}
      <main className="scroll" onTouchStart={e => { touch.current = e.touches[0].clientX; }} onTouchEnd={e => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 70) go(i + (d < 0 ? 1 : -1)); }}>
        {!p ? <div className="empty"><p className="serif muted">This document has no pages yet.</p><button className="btn" onClick={onBatch}>Add pages</button></div> : (
          <article className="reader">
            <p className="eyebrow">Page {i + 1}</p>
            {p.status === "done" && <p style={{ margin: "6px 0 12px" }}>{p.via === "pdf" ? <span className="d-source chip-s" title="Text taken directly from the PDF, not recognised from an image">PDF text</span> : <span className="d-estimate chip-s" title="OCR confidence is an estimate">OCR {p.conf}%</span>}{p.bookmarked && <span className="chip-s">Bookmarked</span>}</p>}
            {(photo || (low && url)) && url && <button className="photo" onClick={() => setFull(true)} aria-label="Open original photo"><img src={url} alt={`Original photo of page ${i + 1}`} /></button>}
            {low && <div className="notice" style={{ marginBottom: 12 }}><div><strong>Low confidence</strong><span className="muted">Some words may be wrong. Compare with the photo.</span></div></div>}
            {p.status === "done" ? (
              <div className="reader-text" style={{ fontSize: fs }}>{paragraphs(p.text || "").map((t, k) => <p key={k}><Mark text={t} q={term} /></p>)}{!p.text && <p className="muted">No text was found on this page.</p>}</div>
            ) : (
              <div className="notice" role="status"><div><strong>{p.status === "failed" ? "This page couldn't be transcribed" : "This page isn't transcribed yet"}</strong>
                <span className="muted">{p.status === "failed" ? p.error : "Open the upload screen to continue."}</span><div style={{ marginTop: 8 }}><button className="btn" style={{ height: 36 }} onClick={onBatch}>Go to upload</button></div></div></div>
            )}
          </article>
        )}
      </main>
      <div className="bottombar">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="muted" style={{ fontSize: 12 }}>1</span>
          <input type="range" className="range" min={1} max={Math.max(n, 1)} value={i + 1} onChange={e => go(Number(e.target.value) - 1)} aria-label="Page" disabled={n < 2} />
          <span className="muted" style={{ fontSize: 12 }}>{n}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
          <button className="ib" aria-label="Smaller text" onClick={() => setSize(-2)}><span style={{ fontSize: 14 }}>A−</span></button>
          <button className="ib" aria-label="Larger text" onClick={() => setSize(2)}><span style={{ fontSize: 19, fontWeight: 500 }}>A+</span></button>
          <button className="ib" aria-label={p?.bookmarked ? "Remove bookmark" : "Bookmark this page"} aria-pressed={!!p?.bookmarked} disabled={!p} onClick={() => p && db.pages.update(p.id, { bookmarked: !p.bookmarked })}><Bookmark size={20} strokeWidth={1.5} fill={p?.bookmarked ? "currentColor" : "none"} /></button>
          <button className="pill" aria-pressed={photo} disabled={!p} onClick={() => setPhoto(v => !v)}><ImageIcon size={16} strokeWidth={1.5} aria-hidden />{photo ? "Hide photo" : "View photo"}</button>
        </div>
      </div>
      {full && url && <div className="photo-full" role="dialog" aria-label="Original photo"><button className="ib" style={{ position: "fixed", top: 12, right: 12, background: "var(--surface)" }} aria-label="Close photo" onClick={() => setFull(false)}><X size={20} /></button><img src={url} alt="Original page photo" /></div>}
      {create && doc && <CreateSheet doc={{ id: docId, title: doc.title, pages: pages.filter(x => x.status === "done").length }} onClose={() => setCreate(false)} onPick={(pr, d) => { setCreate(false); onTransform(pr, d); }} />}
      {marks && (<>
        <div className="scrim" onClick={() => setMarks(false)} />
        <section className="sheet" aria-label="Bookmarks"><div className="grab" /><p className="eyebrow" style={{ marginBottom: 8 }}>Bookmarks</p>
          {pages.some(x => x.bookmarked) ? pages.map((x, k) => x.bookmarked && <button key={x.id} className="row" onClick={() => { go(k); setMarks(false); }}><Bookmark size={16} strokeWidth={1.5} aria-hidden /><b>Page {k + 1}</b></button>)
            : <p className="muted">No bookmarks yet. Use the bookmark button below the page.</p>}</section></>)}
    </>
  );
}
