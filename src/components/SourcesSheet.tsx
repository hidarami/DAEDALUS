import { usePref } from "../providers/usePref";
import type { Source } from "../search/tavily";

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
/** The sources behind an answer. Hidden until the Sources pill is tapped. */
export function SourcesSheet({ sources, hot, onClose }: { sources: Source[]; hot: number | null; onClose: () => void }) {
  const [cites, setCites] = usePref("ws.cites", "show");
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <section className="sheet" aria-label="Sources"><div className="grab" />
        <div className="row" style={{ justifyContent: "space-between", padding: 0, marginBottom: 8 }}>
          <span><b style={{ fontWeight: 500 }}>Sources</b> <span className="muted">· {sources.length}</span></span>
          <label className="row" style={{ padding: 0, gap: 8, width: "auto", minHeight: 36, fontSize: 13 }}>Numbers in answers
            <button className="toggle" role="switch" aria-checked={cites === "show"} aria-label="Show citation numbers in answers" onClick={() => setCites(cites === "show" ? "hide" : "show")} /></label>
        </div>
        <ol className="src-list">{sources.map(x => (
          <li key={x.n} className={hot === x.n ? "hot" : ""}><span className="src-n">{x.n}</span>
            <span className="grow" style={{ minWidth: 0 }}><a href={x.url} target="_blank" rel="noreferrer">{x.title}</a><small>{host(x.url)}</small></span></li>))}</ol>
      </section>
    </>
  );
}
