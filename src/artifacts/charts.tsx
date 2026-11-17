import { useEffect, useRef } from "react";
import { Chart, registerables, type ChartConfiguration } from "chart.js";
import type { ChartSpec } from "./types";
Chart.register(...registerables);

const SANS = '"Inter Variable", system-ui, sans-serif';
/** Warm, editorial chart colours that read well on the ivory surface. */
export const CHART_COLORS = ["#B5502F", "#2F5D7C", "#4C6B3C", "#8A5A12", "#7C3F58", "#A8562F", "#5E5D57", "#C08A6A"];
const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
const palette = (light: boolean) => light
  ? { ink: "#141413", muted: "#5E5D57", grid: "rgba(20,20,19,.09)", surface: "#FAF9F5", line: "#E3E0D5" }
  : { ink: "#F1EFE7", muted: "#A5A29A", grid: "rgba(241,239,231,.14)", surface: "#1E1D1B", line: "#363330" };
const isDark = () => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark";

function config(spec: ChartSpec, forImage = false): ChartConfiguration {
  const round = spec.type === "pie" || spec.type === "doughnut";
  const area = spec.type === "area", radar = spec.type === "radar";
  const type = area ? "line" : spec.type, u = spec.unit ?? "";
  const t = palette(forImage || !isDark());
  const tick = { color: t.muted, font: { family: SANS, size: forImage ? 17 : 11 }, padding: 6, maxRotation: 0, autoSkipPadding: 14 };
  return {
    type: type as ChartConfiguration["type"],
    data: {
      labels: spec.labels,
      datasets: spec.series.map((s, i) => {
        const color = CHART_COLORS[i % CHART_COLORS.length];
        return {
          label: s.name, data: s.values,
          backgroundColor: round ? spec.labels.map((_, k) => CHART_COLORS[k % CHART_COLORS.length]) : radar || area ? alpha(color, .18) : color,
          borderColor: round ? t.surface : color,
          borderWidth: round ? 3 : 2.5,
          hoverBackgroundColor: round ? spec.labels.map((_, k) => alpha(CHART_COLORS[k % CHART_COLORS.length], .9)) : round ? undefined : alpha(color, .85),
          fill: area || radar,
          tension: 0.35,
          pointRadius: type === "line" || radar ? (forImage ? 4 : 2.5) : 0,
          pointHoverRadius: 5, pointBackgroundColor: color, pointBorderColor: t.surface, pointBorderWidth: 1.5,
          borderRadius: spec.type === "bar" ? 6 : 0,
          maxBarThickness: spec.type === "bar" ? (forImage ? 68 : 42) : undefined,
          spanGaps: true,
        };
      }),
    },
    options: {
      responsive: !forImage, maintainAspectRatio: false, animation: false, devicePixelRatio: forImage ? 1 : undefined,
      layout: { padding: { top: 4, right: 4, bottom: 2, left: 2 } },
      plugins: {
        legend: {
          display: round || radar || spec.series.length > 1, position: "bottom",
          labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: forImage ? 22 : 14, color: t.ink, font: { family: SANS, size: forImage ? 18 : 12, weight: 500 } },
        },
        title: { display: forImage && !!spec.title, text: spec.title, color: t.ink, padding: { bottom: 18 }, font: { family: '"Newsreader Variable", Georgia, serif', size: 28, weight: "normal" } },
        tooltip: {
          backgroundColor: t.surface, titleColor: t.ink, bodyColor: t.muted, borderColor: t.line, borderWidth: 1,
          cornerRadius: 8, padding: 10, displayColors: true, boxWidth: 8, boxHeight: 8, usePointStyle: true,
          titleFont: { family: SANS, size: 12, weight: 600 }, bodyFont: { family: SANS, size: 12 },
          callbacks: { label: (c: { dataset: { label?: string }; formattedValue: string }) => `${c.dataset.label ? c.dataset.label + ": " : ""}${c.formattedValue}${u}` },
        },
      },
      ...(radar ? {
        scales: {
          r: { angleLines: { color: t.grid }, grid: { color: t.grid }, beginAtZero: true,
            pointLabels: { color: t.ink, font: { family: SANS, size: forImage ? 17 : 11, weight: 500 } },
            ticks: { display: false, stepSize: undefined, backdropColor: "transparent" } },
        },
      } : round ? {} : {
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: tick },
          y: { beginAtZero: true, grid: { color: t.grid, drawTicks: false }, border: { display: false },
            ticks: { ...tick, callback: (v: string | number) => `${v}${u}` } },
        },
      }),
    },
  } as unknown as ChartConfiguration;
}

export function ChartCanvas({ spec, fill }: { spec: ChartSpec; fill?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), key = JSON.stringify(spec);
  useEffect(() => { const c = new Chart(ref.current!, config(spec)); return () => c.destroy(); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = spec.series[0];
  const alt = `${spec.title || spec.type} chart: ${spec.labels.map((l, i) => `${l} ${first?.values[i] ?? "no data"}`).join(", ")}`;
  return <div className={fill ? "chart-box fill" : "chart-box"}><canvas ref={ref} role="img" aria-label={alt} /></div>;
}
/** A chart as an image, for sharing. */
export async function chartPng(spec: ChartSpec, w = 1200, h = 720): Promise<Blob> {
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  const c = new Chart(canvas, { ...config(spec, true), plugins: [{ id: "bg", beforeDraw: ch => { ch.ctx.save(); ch.ctx.fillStyle = "#FAF9F5"; ch.ctx.fillRect(0, 0, ch.width, ch.height); ch.ctx.restore(); } }] });
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error("image failed"))), "image/png")); c.destroy(); return blob;
}
