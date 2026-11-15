import { useEffect, useState } from "react";

/** Mermaid is large, so it loads only when a diagram is first opened. */
const svgMemo = new Map<string, string>();
export async function mermaidSvg(code: string) {
  const hit = svgMemo.get(code); if (hit) return hit;
  const mermaid = (await import("mermaid")).default;
  mermaid.initialize({ startOnLoad: false, look: "classic", securityLevel: "strict", suppressErrorRendering: true, theme: "base",
    themeVariables: { fontFamily: "Inter Variable, system-ui, sans-serif", primaryColor: "#F5E1D8", primaryTextColor: "#141413", primaryBorderColor: "#B5502F",
      lineColor: "#5E5D57", secondaryColor: "#E8E4D9", tertiaryColor: "#FAF9F5", background: "#FAF9F5" } });
  const svg = (await mermaid.render(`mm${Math.random().toString(36).slice(2)}`, code)).svg;
  if (svgMemo.size >= 60) svgMemo.delete(svgMemo.keys().next().value!); svgMemo.set(code, svg); return svg;
}
export function Diagram({ content }: { content: string }) {
  const [svg, setSvg] = useState(""), [err, setErr] = useState("");
  useEffect(() => {
    let off = false; setErr(""); setSvg("");
    mermaidSvg(content).then(s => { if (!off) setSvg(s); }, e => { if (!off) setErr(String(e?.message ?? e).split("\n")[0]); });
    return () => { off = true; };
  }, [content]);
  if (err) return <div className="notice" role="alert"><div><strong>This diagram has a syntax error</strong><span className="muted">{err}</span><br /><span className="muted">Open Edit to fix it, or ask for changes.</span></div></div>;
  return svg ? <div className="diagram" dangerouslySetInnerHTML={{ __html: svg }} /> : <p className="muted">Drawing…</p>;
}
