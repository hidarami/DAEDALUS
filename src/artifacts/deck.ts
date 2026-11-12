import PptxGenJS from "pptxgenjs";
import type { Deck } from "./types";

export const DECK = { dark: "1F1E1D", ivory: "FAF9F5", tint: "F5E1D8", ink: "141413", muted: "5E5D57", accent: "B5502F", light: "C9C5B8" };
const PAL = ["B5502F", "D97757", "E8B49F", "5E5D57", "2F5D7C", "8A5A12", "4C6B3C"];
const SERIF = "Georgia", SANS = "Calibri"; // fonts that exist on every PowerPoint

export async function deckToPptx(deck: Deck, title: string): Promise<Blob> {
  const pptx = new PptxGenJS(); pptx.layout = "LAYOUT_WIDE"; pptx.title = title; pptx.author = "Workspace";
  const heading = (slide: PptxGenJS.Slide, t: string, color = DECK.ink) => slide.addText(t, { x: 0.8, y: 0.5, w: 11.7, h: 0.9, fontFace: SERIF, fontSize: 32, color, valign: "top" });
  const list = (slide: PptxGenJS.Slide, items: string[], x: number, w: number) =>
    slide.addText(items.map(t => ({ text: t, options: { bullet: true, breakLine: true } })), { x, y: 1.7, w, h: 4.9, fontFace: SANS, fontSize: 22, color: DECK.ink, paraSpaceAfter: 10, valign: "top" });
  for (const s of deck.slides) {
    const slide = pptx.addSlide(); if (s.notes) slide.addNotes(s.notes);
    switch (s.layout) {
      case "title":
        slide.background = { color: DECK.dark };
        slide.addShape(pptx.ShapeType.rect, { x: 0.8, y: 2.3, w: 0.9, h: 0.06, fill: { color: DECK.accent }, line: { color: DECK.accent } });
        slide.addText(s.title, { x: 0.8, y: 2.5, w: 11.5, h: 1.8, fontFace: SERIF, fontSize: 48, color: DECK.ivory, valign: "top" });
        if (s.subtitle) slide.addText(s.subtitle, { x: 0.8, y: 4.4, w: 11.5, h: 0.8, fontFace: SANS, fontSize: 20, color: DECK.light, valign: "top" });
        break;
      case "section":
        slide.background = { color: DECK.tint };
        slide.addText(s.title, { x: 0.8, y: 2.6, w: 11.5, h: 1.6, fontFace: SERIF, fontSize: 44, color: DECK.ink, valign: "middle" });
        break;
      case "two-column":
        slide.background = { color: DECK.ivory }; heading(slide, s.title); list(slide, s.bullets ?? [], 0.8, 5.6); list(slide, s.right ?? [], 6.9, 5.6); break;
      case "stats": {
        slide.background = { color: DECK.tint }; heading(slide, s.title);
        const st = s.stats ?? [], w = 11.7 / Math.max(st.length, 1);
        st.forEach((x, i) => {
          slide.addText(x.value, { x: 0.8 + i * w, y: 2.4, w: w - 0.2, h: 1.5, fontFace: SERIF, fontSize: 60, color: DECK.accent, valign: "top" });
          slide.addText(x.label, { x: 0.8 + i * w, y: 4.0, w: w - 0.3, h: 1.2, fontFace: SANS, fontSize: 16, color: DECK.muted, valign: "top" });
        });
        break;
      }
      case "chart": {
        slide.background = { color: DECK.ivory }; heading(slide, s.title);
        const c = s.chart!, round = c.type === "pie" || c.type === "doughnut";
        slide.addChart(c.type as PptxGenJS.CHART_NAME, c.series.map(se => ({ name: se.name, labels: c.labels, values: se.values.map(v => v ?? 0) })), {
          x: 0.8, y: 1.6, w: 11.7, h: 5.2, chartColors: round ? c.labels.map((_, i) => PAL[i % PAL.length]) : c.series.map((_, i) => PAL[i % PAL.length]),
          showLegend: round || c.series.length > 1, legendPos: "b", legendFontFace: SANS, legendFontSize: 14, catAxisLabelFontFace: SANS, valAxisLabelFontFace: SANS, barDir: "col" });
        break;
      }
      default: slide.background = { color: DECK.ivory }; heading(slide, s.title); list(slide, s.bullets ?? [], 0.8, 11.7);
    }
  }
  return (await pptx.write({ outputType: "blob" })) as Blob;
}
