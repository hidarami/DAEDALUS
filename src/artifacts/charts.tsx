import { useEffect, useRef } from "react";
import { Chart, registerables, type ChartConfiguration } from "chart.js";
import type { ChartSpec } from "./types";
import { PALETTE } from "./sheet";
Chart.register(...registerables);

const INK = "#3A3936", MUTED = "#5E5D57", GRID = "#E3E0D5";
function config(spec: ChartSpec, forImage = false): ChartConfiguration {
  const round = spec.type === "pie" || spec.type === "doughnut", u = spec.unit ?? "";
  return {
    type: spec.type,
    data: { labels: spec.labels, datasets: spec.series.map((s, i) => ({
      label: s.name, data: s.values,
      backgroundColor: round ? spec.labels.map((_, k) => PALETTE[k % PALETTE.length]) : spec.type === "line" ? PALETTE[i % PALETTE.length] : PALETTE[i % PALETTE.length],
      borderColor: round ? "#FAF9F5" : PALETTE[i % PALETTE.length], borderWidth: round ? 2 : 2, tension: 0.3, pointRadius: spec.type === "line" ? 3 : 0, borderRadius: spec.type === "bar" ? 3 : 0 })) },
    options: {
      responsive: !forImage, maintainAspectRatio: false, animation: false, devicePixelRatio: forImage ? 1 : undefined,
      plugins: {
        legend: { display: round || spec.series.length > 1, position: "bottom", labels: { color: INK, font: { family: "Inter Variable, system-ui, sans-serif", size: forImage ? 18 : 12 } } },
        title: { display: forImage && !!spec.title, text: spec.title, color: "#141413", font: { family: "Georgia, serif", size: 26, weight: "normal" } },
        tooltip: { callbacks: { label: c => `${c.dataset.label ? c.dataset.label + ": " : ""}${c.formattedValue}${u}` } },
      },
      ...(round ? {} : { scales: { x: { grid: { display: false }, ticks: { color: MUTED, font: { size: forImage ? 16 : 11 } } }, y: { grid: { color: GRID }, ticks: { color: MUTED, font: { size: forImage ? 16 : 11 }, callback: v => `${v}${u}` } } } }),
    },
  };
}
export function ChartCanvas({ spec, fill }: { spec: ChartSpec; fill?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), key = JSON.stringify(spec);
  useEffect(() => { const c = new Chart(ref.current!, config(spec)); return () => c.destroy(); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const alt = `${spec.title || spec.type} chart: ${spec.labels.map((l, i) => `${l} ${spec.series[0].values[i] ?? "no data"}`).join(", ")}`;
  return <div className={fill ? "chart-box fill" : "chart-box"}><canvas ref={ref} role="img" aria-label={alt} /></div>;
}
/** A chart as an image, for sharing. */
export async function chartPng(spec: ChartSpec, w = 1200, h = 720): Promise<Blob> {
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  const c = new Chart(canvas, { ...config(spec, true), plugins: [{ id: "bg", beforeDraw: ch => { ch.ctx.save(); ch.ctx.fillStyle = "#FAF9F5"; ch.ctx.fillRect(0, 0, ch.width, ch.height); ch.ctx.restore(); } }] });
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error("image failed"))), "image/png")); c.destroy(); return blob;
}
