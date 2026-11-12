// Presentation export check. Run: npx tsx scripts/deck-test.ts   (verify with python-pptx / LibreOffice)
import { writeFileSync } from "node:fs";
import { parseDeck, parseDashboard } from "../src/artifacts/types";
import { deckToPptx } from "../src/artifacts/deck";
const ok = (c: boolean, m: string) => { console.log(c ? "PASS" : "FAIL", m); if (!c) process.exitCode = 1; };
const content = JSON.stringify({ slides: [
  { layout: "title", title: "The Cell Cycle", subtitle: "From growth to division, in four steps" },
  { layout: "bullets", title: "Four stages", bullets: ["G1: the cell grows", "S: DNA is copied", "G2: final checks", "M: mitosis divides the cell"], notes: "Say: interphase is the longest." },
  { layout: "stats", title: "Key numbers", stats: [{ value: "90%", label: "of a cell's life is spent in interphase" }, { value: "4", label: "main stages of mitosis" }, { value: "2", label: "identical daughter cells" }] },
  { layout: "chart", title: "Time in each phase", chart: { type: "bar", labels: ["G1", "S", "G2", "M"], series: [{ name: "Hours", values: [11, 8, 4, 1] }] } },
  { layout: "two-column", title: "Compare", bullets: ["Mitosis", "One division"], right: ["Meiosis", "Two divisions"] },
  { layout: "section", title: "Check yourself" },
  { layout: "weird", title: "Unknown layout falls back" }] });
const deck = parseDeck(content)!; ok(deck.slides.length === 7 && deck.slides[6].layout === "bullets" && deck.slides[3].chart?.labels.length === 4, "deck parsed, unknown layout falls back to bullets");
writeFileSync("/tmp/test.pptx", Buffer.from(await (await deckToPptx(deck, "Cell cycle")).arrayBuffer())); console.log("written");
ok(parseDashboard('{"title":"D","kpis":[{"label":"Avg","value":"82"}],"charts":[{"type":"line","title":"T","labels":["a","b"],"series":[{"name":"s","values":[1,"2"]}]}]}')?.charts[0].series[0].values[1] === 2, "dashboard parsed, numeric strings coerced");
ok(parseDashboard('{"labels":["a"],"series":[{"name":"s","values":[1,"x"]}]}') === null, "dashboard rejects non-numeric values");
