import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Plus, ArrowLeft, ArrowRight, Trash2, RotateCcw } from "lucide-react";
import { db, uid, type Page } from "../data/db";
import { prepareImage } from "../docs/images";
import { blobHash } from "../cache/hash";
import { isPdf, readPdf } from "../docs/pdf";
import { runDoc, stopDoc, useRunning } from "../docs/ocr";
import { useObjectUrl } from "../docs/useObjectUrl";

const shrinkPref = () => { try { return localStorage.getItem("ws.shrink") !== "0"; } catch { return true; } };

function Tile({ p, n, selected, onSelect, onRetry }: { p: Page; n: number; selected: boolean; onSelect: () => void; onRetry: () => void }) {
  const url = useObjectUrl(p.blob);
  const label = p.status === "done" ? `p. ${n} ✓` : p.status === "failed" ? `p. ${n} failed` : p.status === "processing" ? `p. ${n}` : `p. ${n} waiting`;
  return (
    <div className={`tile ${p.status}`} aria-pressed={selected}>
      <button className="tile-hit" onClick={onSelect} aria-label={`Page ${n}, ${p.status}`}>{url && <img src={url} alt="" />}</button>
      <div className="lab"><span>{label}</span>{p.status === "failed" && <button className="retry" onClick={onRetry}>Retry</button>}</div>
      {p.status === "processing" && <div className="bar"><i style={{ width: `${Math.round(p.progress * 100)}%` }} /></div>}
    </div>
  );
}

export function BatchScreen({ docId, onBack, onRead }: { docId: string; onBack: () => void; onRead: () => void }) {
  const doc = useLiveQuery(() => db.docs.get(docId), [docId]);
  const pages = useLiveQuery(() => db.pages.where("docId").equals(docId).sortBy("order"), [docId]) ?? [];
  const running = useRunning(docId);
  const [sel, setSel] = useState<string | null>(null);
  const [prep, setPrep] = useState<{ n: number; total: number; pdf?: boolean } | null>(null), [pdfNote, setPdfNote] = useState("");
  const [skipped, setSkipped] = useState(0);
  const [shrink, setShrink] = useState(shrinkPref);
  const input = useRef<HTMLInputElement>(null);
  const count = (s: Page["status"]) => pages.filter(p => p.status === s).length;
  const done = count("done"), failed = count("failed"), waiting = count("waiting") + count("processing");
  const idx = pages.findIndex(p => p.id === sel);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    let order = pages.reduce((m, p) => Math.max(m, p.order), 0), bad = 0; setSkipped(0); setPdfNote("");
    for (let i = 0; i < files.length; i++) {
      setPrep({ n: i + 1, total: files.length });
      try {
        if (isPdf(files[i])) {
          // A PDF with its own text needs no OCR: that text is exact. Scanned pages go to the OCR queue like photos.
          for await (const pg of readPdf(files[i], shrink ? 2000 : 3000)) {
            setPrep({ n: pg.n, total: pg.total, pdf: true });
            const digital = pg.text.replace(/\s/g, "").length >= 40;
            await db.pages.add({ id: uid(), docId, order: ++order, blob: pg.blob, w: pg.w, h: pg.h, hash: digital ? undefined : await blobHash(pg.blob), ...(digital ? { status: "done", progress: 1, text: pg.text, conf: 100, via: "pdf" } : { status: "waiting", progress: 0 }) });
          }
        } else {
          const img = await prepareImage(files[i], shrink);
          await db.pages.add({ id: uid(), docId, order: ++order, status: "waiting", progress: 0, hash: await blobHash(img.blob), ...img });
        }
      } catch (e) { bad++; if (/password/i.test(String((e as Error)?.name) + (e as Error)?.message)) setPdfNote("A PDF is password-protected. Remove the password and add it again."); }
    }
    setPrep(null); setSkipped(bad); await db.docs.update(docId, { updatedAt: Date.now() });
    if (input.current) input.current.value = "";
  }
  const swap = async (a: Page, b?: Page) => { if (!b) return; await db.transaction("rw", db.pages, async () => { await db.pages.update(a.id, { order: b.order }); await db.pages.update(b.id, { order: a.order }); await db.docs.update(docId, { updatedAt: Date.now() }); }); };
  const retry = async (id: string) => { await db.pages.update(id, { status: "waiting", error: undefined }); void runDoc(docId); };
  const retryAll = async () => { await db.pages.where("docId").equals(docId).filter(p => p.status === "failed").modify({ status: "waiting", error: undefined }); void runDoc(docId); };

  const main = running ? { text: "Pause after this page", go: () => stopDoc(docId), off: false }
    : waiting ? { text: `${done || failed ? "Resume" : "Transcribe"} ${waiting} ${waiting === 1 ? "page" : "pages"}`, go: () => void runDoc(docId), off: false }
    : failed ? { text: `Retry ${failed} failed`, go: () => void retryAll(), off: false }
    : done ? { text: "Open reader", go: onRead, off: false } : { text: "Add pages first", go: () => {}, off: true };

  return (
    <>
      <header className="topbar">
        <button className="ib" aria-label="Back" onClick={onBack}><ChevronLeft size={22} strokeWidth={1.5} /></button>
        <span style={{ fontWeight: 500 }}>Add pages</span><span style={{ width: 44 }} />
      </header>
      <main className="scroll">
        <label className="eyebrow" htmlFor="doc-title">Document name</label>
        <div className="search" style={{ height: 44, margin: "6px 0 16px" }}>
          <input id="doc-title" key={doc?.id} defaultValue={doc?.title} onBlur={e => e.target.value.trim() && db.docs.update(docId, { title: e.target.value.trim() })} placeholder="e.g. Biology, Chapter 4" />
        </div>
        <p style={{ fontWeight: 500 }}>{done} of {pages.length} transcribed{prep ? ` · preparing ${prep.pdf ? "PDF page " : ""}${prep.n} of ${prep.total}` : ""}</p>
        <div className="meter" style={{ marginBottom: 12 }}><i style={{ width: pages.length ? `${(done / pages.length) * 100}%` : 0 }} /></div>
        {skipped > 0 && <div className="notice" role="alert" style={{ marginBottom: 12 }}><div><strong>{skipped} {skipped === 1 ? "file" : "files"} couldn't be read and {skipped === 1 ? "was" : "were"} skipped.</strong>{pdfNote && <span className="muted">{pdfNote}</span>}</div></div>}
        <div className="grid">
          {pages.map((p, i) => <Tile key={p.id} p={p} n={i + 1} selected={p.id === sel} onSelect={() => setSel(p.id === sel ? null : p.id)} onRetry={() => retry(p.id)} />)}
          <button className="tile add" onClick={() => input.current?.click()} aria-label="Add photos or PDFs"><span><Plus size={20} aria-hidden /><br />Add</span></button>
        </div>
        <input ref={input} type="file" accept="image/*,application/pdf" multiple hidden onChange={e => add(e.target.files)} data-testid="file-input" />
        {sel && idx >= 0 && (
          <div className="selbar" role="toolbar" aria-label={`Page ${idx + 1} actions`}>
            <span>Page {idx + 1}</span>
            <button className="ib sm" aria-label="Move earlier" disabled={idx === 0} onClick={() => swap(pages[idx], pages[idx - 1])}><ArrowLeft size={18} strokeWidth={1.5} /></button>
            <button className="ib sm" aria-label="Move later" disabled={idx === pages.length - 1} onClick={() => swap(pages[idx], pages[idx + 1])}><ArrowRight size={18} strokeWidth={1.5} /></button>
            {pages[idx].status !== "waiting" && pages[idx].status !== "processing" && <button className="ib sm" aria-label="Transcribe again" onClick={() => retry(sel)}><RotateCcw size={18} strokeWidth={1.5} /></button>}
            <button className="ib sm" aria-label="Remove page" disabled={pages[idx].status === "processing"} onClick={async () => { await db.pages.delete(sel); await db.docs.update(docId, { updatedAt: Date.now() }); setSel(null); }}><Trash2 size={18} strokeWidth={1.5} /></button>
          </div>
        )}
        {pages.some(p => p.status === "failed") && <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>{pages.find(p => p.status === "failed")?.error}</p>}
      </main>
      <div className="foot">
        <label className="row" style={{ justifyContent: "space-between", padding: 0 }}><span>Shrink photos before saving</span>
          <button className="toggle" role="switch" aria-checked={shrink} aria-label="Shrink photos" onClick={() => { setShrink(!shrink); try { localStorage.setItem("ws.shrink", shrink ? "0" : "1"); } catch { /* ignore */ } }} /></label>
        <button className="btn primary" style={{ width: "100%", marginTop: 12 }} disabled={main.off || !!prep} onClick={main.go}>{main.text}</button>
        {done > 0 && done < pages.length && !running && <button className="btn" style={{ width: "100%", marginTop: 8 }} onClick={onRead}>Read what's done</button>}
      </div>
    </>
  );
}
