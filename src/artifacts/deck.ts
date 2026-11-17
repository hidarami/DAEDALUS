import PptxGenJS from "pptxgenjs";
import type { Deck, Slide } from "./types";

export const DECK = { dark: "1F1E1D", ivory: "FAF9F5", tint: "F5E1D8", ink: "141413", muted: "5E5D57", accent: "B5502F", light: "C9C5B8" };
const PAL = ["B5502F", "2F5D7C", "4C6B3C", "8A5A12", "7C3F58", "A8562F", "5E5D57", "C08A6A"];
const SERIF = "Georgia", SANS = "Calibri";
/* A 16:9 ballot: consistent margins, one idea per slide, and nothing smaller than 20 pt. */
const W = 13.333, M = 0.8, CW = W - M * 2, RULE_Y = 1.32, BODY_Y = 1.72;

const bulletSize = (s: Slide) => {
  const n = (s.bullets?.length ?? 0) + (s.right?.length ?? 0), chars = [...(s.bullets ?? []), ...(s.right ?? [])].join(" ").length;
  return n > 7 || chars > 340 ? 20 : n > 5 || chars > 220 ? 22 : 24;
};

export async function deckToPptx(deck: Deck, title: string): Promise<Blob> {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE"; pptx.title = title; pptx.author = "DAEDALUS"; pptx.subject = "Made with DAEDALUS";
  const heading = (slide: PptxGenJS.Slide, t: string, color = DECK.ink) => {
    slide.addText(t, { x: M, y: 0.5, w: CW, h: 0.78, fontFace: SERIF, fontSize: 32, color, valign: "top", margin: 0 });
    slide.addShape(pptx.ShapeType.rect, { x: M, y: RULE_Y, w: 0.95, h: 0.05, fill: { color: DECK.accent }, line: { color: DECK.accent } });
  };
  const list = (slide: PptxGenJS.Slide, items: string[], x: number, w: number, size: number) =>
    slide.addText(items.map(t => ({ text: t, options: { bullet: { indent: 18 }, breakLine: true } })),
      { x, y: BODY_Y, w, h: 5.05, fontFace: SANS, fontSize: size, color: DECK.ink, paraSpaceAfter: 12, valign: "top", margin: 0 });

  for (const s of deck.slides) {
    const slide = pptx.addSlide(); if (s.notes) slide.addNotes(s.notes);
    switch (s.layout) {
      case "title":
        slide.background = { color: DECK.dark };
        slide.addShape(pptx.ShapeType.rect, { x: M, y: 2.15, w: 0.95, h: 0.06, fill: { color: DECK.accent }, line: { color: DECK.accent } });
        slide.addText(s.title, { x: M, y: 2.4, w: CW - 0.4, h: 1.7, fontFace: SERIF, fontSize: 44, color: DECK.ivory, valign: "top", margin: 0 });
        if (s.subtitle) slide.addText(s.subtitle, { x: M, y: 4.3, w: CW - 1.2, h: 0.9, fontFace: SANS, fontSize: 24, color: DECK.light, valign: "top", margin: 0 });
        break;
      case "section":
        slide.background = { color: DECK.tint };
        slide.addText("SECTION", { x: M, y: 2.55, w: CW, h: 0.4, fontFace: SANS, fontSize: 20, color: DECK.accent, bold: true, charSpacing: 2, margin: 0 });
        slide.addText(s.title, { x: M, y: 3.0, w: CW, h: 1.5, fontFace: SERIF, fontSize: 44, color: DECK.ink, valign: "top", margin: 0 });
        break;
      case "two-column": {
        const size = bulletSize(s);
        slide.background = { color: DECK.ivory }; heading(slide, s.title);
        list(slide, s.bullets ?? [], M, (CW - 0.6) / 2, size);
        list(slide, s.right ?? [], M + (CW + 0.6) / 2, (CW - 0.6) / 2, size);
        break;
      }
      case "stats": {
        slide.background = { color: DECK.tint }; heading(slide, s.title);
        const st = (s.stats ?? []).slice(0, 4), gap = 0.24, count = Math.max(st.length, 1);
        const cardW = (CW - gap * (count - 1)) / count;
        st.forEach((x, i) => {
          const x0 = M + i * (cardW + gap);
          slide.addShape(pptx.ShapeType.roundRect, { x: x0, y: 1.95, w: cardW, h: 3.4, fill: { color: DECK.ivory }, line: { color: "E3E0D5", width: 1 }, rectRadius: 0.12 });
          slide.addText(x.value, { x: x0 + 0.25, y: 2.3, w: cardW - 0.5, h: 1.5, fontFace: SERIF, fontSize: count > 3 ? 42 : 50, color: DECK.accent, valign: "top", margin: 0, fit: "shrink" });
          slide.addText(x.label, { x: x0 + 0.25, y: 3.9, w: cardW - 0.5, h: 1.15, fontFace: SANS, fontSize: 22, color: DECK.muted, valign: "top", margin: 0, fit: "shrink" });
        });
        break;
      }
      case "chart": {
        slide.background = { color: DECK.ivory }; heading(slide, s.title);
        const c = s.chart!, round = c.type === "pie" || c.type === "doughnut";
        slide.addChart(c.type as PptxGenJS.CHART_NAME, c.series.map(se => ({ name: se.name, labels: c.labels, values: se.values.map(v => v ?? 0) })), {
          x: M, y: BODY_Y - 0.1, w: CW, h: 5.2, chartColors: round ? c.labels.map((_, i) => PAL[i % PAL.length]) : c.series.map((_, i) => PAL[i % PAL.length]),
          showLegend: round || c.series.length > 1, legendPos: "b", legendFontFace: SANS, legendFontSize: 20, legendColor: DECK.ink,
          catAxisLabelFontFace: SANS, catAxisLabelFontSize: 20, catAxisLabelColor: DECK.muted,
          valAxisLabelFontFace: SANS, valAxisLabelFontSize: 20, valAxisLabelColor: DECK.muted,
          showValue: false, barDir: "col", barGapWidthPct: 55,
        });
        break;
      }
      default: {
        slide.background = { color: DECK.ivory }; heading(slide, s.title);
        list(slide, s.bullets ?? [], M, CW, bulletSize(s));
      }
    }
  }
  return (await pptx.write({ outputType: "blob" })) as Blob;
}
