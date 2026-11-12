import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Download, ArrowUp, X } from "lucide-react";
import { db } from "../data/db";
import { KIND_LABEL, validate, parseCards, parseQuiz } from "../artifacts/types";
import { addVersion, latest } from "../artifacts/store";
import { ArtifactView } from "../artifacts/views/ArtifactView";
import { mermaidSvg } from "../artifacts/views/Diagram";
import { Editor } from "../artifacts/Editors";
import { reviseArtifact } from "../artifacts/ai";
import { cardsCsv, cardsMarkdown, markdownToDocx, quizMarkdown, safeName, saveFile } from "../artifacts/export";
import { explain } from "../providers/chat";
import { getKey } from "../providers/keys";
import { providerName, type ModelDef, type Thinking } from "../providers/registry";

type Tab = "preview" | "edit" | "versions";
const when = (t: number) => new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
interface Props { id: string; onBack: () => void; model: ModelDef; thinking: Thinking; onUsage: () => void }

export function ArtifactScreen({ id, onBack, model, thinking, onUsage }: Props) {
  const a = useLiveQuery(() => db.artifacts.get(id), [id]);
  const [tab, setTab] = useState<Tab>("preview"), [draft, setDraft] = useState<string | null>(null), [viewVer, setViewVer] = useState<number | null>(null);
  const [ask, setAsk] = useState(""), [busy, setBusy] = useState<AbortController | null>(null), [msg, setMsg] = useState<{ bad: boolean; text: string } | null>(null);
  const [exporting, setExporting] = useState(false), [renaming, setRenaming] = useState(false);
  if (!a) return <><header className="topbar"><button className="ib" aria-label="Back" onClick={onBack}><ChevronLeft size={22} strokeWidth={1.5} /></button></header><main className="scroll"><p className="muted" style={{ padding: 16 }}>This artifact isn't available.</p></main></>;

  const cur = latest(a), shown = viewVer !== null ? a.versions[viewVer] : cur, hasKey = !!getKey(model.provider);
  const content = tab === "edit" && draft !== null ? draft : shown.content;
  const save = async () => {
    const bad = draft !== null && validate(a.kind, draft);
    if (bad) return setMsg({ bad: true, text: bad });
    if (draft !== null) await addVersion(id, draft, "Edited by you");
    setDraft(null); setMsg(null); setTab("preview"); setViewVer(null);
  };
  const revise = async () => {
    const instruction = ask.trim(); if (!instruction || busy) return;
    const ac = new AbortController(); setBusy(ac); setMsg(null);
    try {
      const text = await reviseArtifact({ model, thinking, key: getKey(model.provider), kind: a.kind, content: draft ?? cur.content, instruction, signal: ac.signal });
      await addVersion(id, text, `AI: ${instruction.slice(0, 80)}`); onUsage(); setAsk(""); setDraft(null); setViewVer(null); setTab("preview");
    } catch (e) { if (!ac.signal.aborted) setMsg({ bad: true, text: (e as Error).message?.startsWith("The AI's") ? (e as Error).message : explain(e, providerName(model.provider)).text }); }
    finally { setBusy(null); }
  };

  const text = new Blob([content], { type: "text/plain" });
  const base = safeName(a.title);
  const formats: { label: string; make: () => Promise<[string, Blob]> }[] = {
    document: [{ label: "Word document (.docx)", make: async () => [`${base}.docx`, await markdownToDocx(content)] as [string, Blob] }, { label: "Markdown (.md)", make: async () => [`${base}.md`, text] as [string, Blob] }],
    flashcards: [{ label: "CSV for Anki or Quizlet (.csv)", make: async () => [`${base}.csv`, new Blob([cardsCsv(parseCards(content) ?? [])], { type: "text/csv" })] as [string, Blob] }, { label: "Markdown (.md)", make: async () => [`${base}.md`, new Blob([cardsMarkdown(a.title, parseCards(content) ?? [])])] as [string, Blob] }],
    quiz: [{ label: "Printable with answer key (.md)", make: async () => [`${base}.md`, new Blob([quizMarkdown(a.title, parseQuiz(content) ?? [])])] as [string, Blob] }, { label: "JSON (.json)", make: async () => [`${base}.json`, new Blob([content], { type: "application/json" })] as [string, Blob] }],
    diagram: [{ label: "SVG image (.svg)", make: async () => [`${base}.svg`, new Blob([await mermaidSvg(content)], { type: "image/svg+xml" })] as [string, Blob] }, { label: "Mermaid source (.mmd)", make: async () => [`${base}.mmd`, text] as [string, Blob] }],
    html: [{ label: "Web page (.html)", make: async () => [`${base}.html`, new Blob([content], { type: "text/html" })] as [string, Blob] }],
  }[a.kind];
  const doExport = async (f: (typeof formats)[number]) => { try { const [n, b] = await f.make(); await saveFile(n, b); setMsg({ bad: false, text: `Exported ${n}` }); } catch (e) { setMsg({ bad: true, text: `Export failed: ${(e as Error).message}` }); } setExporting(false); };

  return (
    <>
      <header className="topbar">
        <button className="ib" aria-label="Back" onClick={onBack}><ChevronLeft size={22} strokeWidth={1.5} /></button>
        <div style={{ textAlign: "center", minWidth: 0, flex: 1 }}>
          {renaming ? <input className="title-input" autoFocus defaultValue={a.title} aria-label="Artifact title" onBlur={e => { const t = e.target.value.trim(); if (t) void db.artifacts.update(id, { title: t }); setRenaming(false); }} onKeyDown={e => e.key === "Enter" && e.currentTarget.blur()} />
            : <button className="ellip" style={{ fontWeight: 500, maxWidth: "100%" }} onClick={() => setRenaming(true)} aria-label="Rename">{a.title}</button>}
          <div className="muted" style={{ fontSize: 12 }}>{KIND_LABEL[a.kind]} · Version {a.versions.length}</div>
        </div>
        <button className="ib" aria-label="Export" onClick={() => setExporting(true)}><Download size={20} strokeWidth={1.5} /></button>
      </header>
      <div className="seg tabs" role="tablist">
        {(["preview", "edit", "versions"] as Tab[]).map(t => <button key={t} role="tab" aria-selected={tab === t} aria-checked={tab === t} onClick={() => { setTab(t); setMsg(null); }}>{t[0].toUpperCase() + t.slice(1)}{t === "edit" && draft !== null ? " •" : ""}</button>)}
      </div>
      <main className="scroll" style={{ paddingTop: 12 }}>
        {msg && <div className="notice" role={msg.bad ? "alert" : "status"} style={{ marginBottom: 12 }}><strong style={{ color: msg.bad ? "var(--danger)" : "inherit" }}>{msg.text}</strong></div>}
        {a.partial && tab === "preview" && <div className="notice" style={{ marginBottom: 12 }}><div><strong>This may be incomplete</strong><span className="muted">The AI's answer was cut off or isn't in the expected format. Edit it, or ask for changes.</span></div></div>}
        {tab === "preview" && <>
          {viewVer !== null && <div className="notice" style={{ marginBottom: 12 }}><div><strong>Viewing version {viewVer + 1}</strong><div style={{ marginTop: 8, display: "flex", gap: 8 }}>
            <button className="btn" style={{ height: 36 }} onClick={() => setViewVer(null)}>Back to latest</button>
            <button className="btn primary" style={{ height: 36 }} onClick={async () => { await addVersion(id, shown.content, `Restored version ${viewVer + 1}`); setViewVer(null); }}>Restore this</button></div></div></div>}
          <ArtifactView kind={a.kind} content={shown.content} onFix={() => setTab("edit")} /></>}
        {tab === "edit" && <>
          <Editor key={`${shown.id}`} kind={a.kind} value={content} onChange={setDraft} />
          <div className="foot-inline"><button className="btn primary" disabled={draft === null} onClick={save}>Save as new version</button>{draft !== null && <button className="btn" onClick={() => { setDraft(null); setMsg(null); }}>Discard</button>}</div></>}
        {tab === "versions" && <div className="list">{[...a.versions].map((v, i) => ({ v, i })).reverse().map(({ v, i }) => (
          <div key={v.id} className="card-row"><span className="grow" style={{ minWidth: 0 }}><b>Version {i + 1}{i === a.versions.length - 1 ? " · current" : ""}</b><small>{when(v.ts)} · {v.note}</small></span>
            {i !== a.versions.length - 1 && <button className="btn" style={{ height: 36 }} onClick={() => { setViewVer(i); setTab("preview"); }}>View</button>}</div>))}</div>}
      </main>
      <form className="askbar" onSubmit={e => { e.preventDefault(); void revise(); }}>
        <input value={ask} onChange={e => setAsk(e.target.value)} placeholder={hasKey ? "Ask for changes…" : `Connect ${providerName(model.provider)} to ask for changes`} aria-label="Ask for changes" disabled={!hasKey || !!busy} />
        {busy ? <button type="button" className="send" aria-label="Cancel" onClick={() => busy.abort()}><X size={18} /></button>
          : <button type="submit" className="send" aria-label="Apply change" disabled={!ask.trim() || !hasKey}><ArrowUp size={20} /></button>}
      </form>
      {busy && <p className="muted" role="status" style={{ textAlign: "center", fontSize: 12, padding: "0 0 8px" }}>Rewriting with {model.name}…</p>}
      {exporting && <><div className="scrim" onClick={() => setExporting(false)} /><section className="sheet" aria-label="Export"><div className="grab" /><p className="eyebrow" style={{ marginBottom: 8 }}>Export as</p>
        <div className="list">{formats.map(f => <button key={f.label} className="card-row" style={{ width: "100%", textAlign: "left" }} onClick={() => doExport(f)}>{f.label}</button>)}</div></section></>}
    </>
  );
}
