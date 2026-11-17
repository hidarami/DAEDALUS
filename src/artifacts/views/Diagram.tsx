import { useEffect, useState } from "react";

/** Mermaid is large, so it loads only when a diagram is first opened. */
const svgMemo = new Map<string, string>();
export async function mermaidSvg(code: string) {
  const hit = svgMemo.get(code); if (hit) return hit;
  const mermaid = (await import("mermaid")).default;
  mermaid.initialize({ startOnLoad: false, look: "classic", securityLevel: "strict", suppressErrorRendering: true, theme: "base",
    fontFamily: "Inter Variable, system-ui, sans-serif",
    themeVariables: { fontSize: "15px", fontFamily: "Inter Variable, system-ui, sans-serif", primaryColor: "#FAF9F5", primaryTextColor: "#141413", primaryBorderColor: "#B5502F",
      lineColor: "#8A857A", secondaryColor: "#F5E1D8", tertiaryColor: "#E8E4D9", background: "#FAF9F5", mainBkg: "#FAF9F5",
      clusterBkg: "#F3F0E7", clusterBorder: "#D9D3C4", edgeLabelBackground: "#FAF9F5", textColor: "#141413", nodeBorder: "#B5502F" },
    flowchart: { curve: "basis", nodeSpacing: 40, rankSpacing: 48, padding: 12, htmlLabels: true } });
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
