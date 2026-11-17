import { cardsCsv, cardsMarkdown, markdownToDocx, quizMarkdown, safeName } from "./export";
import { chartFromRanges, computeWorkbook, sheetCsv, workbookToXlsx } from "./sheet";
import { deckToPptx } from "./deck";
import { chartPng } from "./charts";
import { mermaidSvg } from "./views/Diagram";
import { parseCards, parseDashboard, parseDeck, parseQuiz, parseSteps, parseWorkbook, validate, type Kind } from "./types";

export interface Format { label: string; make: () => Promise<[string, Blob]> }
const b = (data: BlobPart, type = "text/plain") => new Blob([data], { type });
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** What an artifact can be exported as. Every format is built from the artifact's own content, never from the screen. */
export function formatsFor(kind: Kind, title: string, content: string): Format[] {
  if (validate(kind, content)) return []; // unusable content can't be exported
  const base = safeName(title), f = (label: string, name: string, make: () => Promise<Blob> | Blob): Format => ({ label, make: async () => [name, await make()] });
  switch (kind) {
    case "document": return [f("Word document (.docx)", `${base}.docx`, () => markdownToDocx(content, title)), f("Markdown (.md)", `${base}.md`, () => b(content))];
    case "flashcards": return [f("CSV for Anki or Quizlet (.csv)", `${base}.csv`, () => b(cardsCsv(parseCards(content) ?? []), "text/csv")), f("Markdown (.md)", `${base}.md`, () => b(cardsMarkdown(title, parseCards(content) ?? [])))];
    case "quiz": return [f("Printable with answer key (.md)", `${base}.md`, () => b(quizMarkdown(title, parseQuiz(content) ?? []))), f("JSON (.json)", `${base}.json`, () => b(content, "application/json"))];
    case "diagram": return [f("SVG image (.svg)", `${base}.svg`, async () => b(await mermaidSvg(content), "image/svg+xml")), f("Mermaid source (.mmd)", `${base}.mmd`, () => b(content))];
    case "html": return [f("Web page (.html)", `${base}.html`, () => b(content, "text/html"))];
    case "spreadsheet": {
      const wb = parseWorkbook(content)!;
      return [f("Excel workbook (.xlsx)", `${base}.xlsx`, async () => new Blob([await workbookToXlsx(wb, title)], { type: XLSX })),
        f(`CSV of "${wb.sheets[0].name}" (.csv)`, `${base}.csv`, () => b(sheetCsv(computeWorkbook(wb), 0), "text/csv"))];
    }
    case "presentation": {
      const deck = parseDeck(content)!;
      const outline = deck.slides.map((s, i) => `## ${i + 1}. ${s.title}\n\n${[s.subtitle, ...(s.bullets ?? []).map(x => `- ${x}`), ...(s.right ?? []).map(x => `- ${x}`), ...(s.stats ?? []).map(x => `- **${x.value}** ${x.label}`)].filter(Boolean).join("\n")}${s.notes ? `\n\n*Notes: ${s.notes}*` : ""}`).join("\n\n");
      return [f("PowerPoint (.pptx)", `${base}.pptx`, () => deckToPptx(deck, title)), f("Outline with notes (.md)", `${base}.md`, () => b(`# ${title}\n\n${outline}`))];
    }
    case "steps": return [f("Markdown outline (.md)", `${base}.md`, () => b(`# ${title}\n\n${(parseSteps(content)?.steps ?? []).map((x, i) => `## ${i + 1}. ${x.title}\n\n${x.text}`).join("\n\n")}`)), f("JSON (.json)", `${base}.json`, () => b(content, "application/json"))];
    case "calculator": return [f("JSON (.json)", `${base}.json`, () => b(content, "application/json"))];
    case "code": return [f(`File (${/\.\w+$/.test(title) ? title : `${base}.txt`})`, /\.\w+$/.test(title) ? safeName(title).replace(/-(\w+)$/, ".$1") : `${base}.txt`, () => b(content))];
    case "chart": {
      const d = parseDashboard(content)!;
      const csv = d.charts.map(c => [`"${c.title}"`, ["", ...c.series.map(s => s.name)].join(","), ...c.labels.map((l, i) => [`"${l}"`, ...c.series.map(s => s.values[i] ?? "")].join(","))].join("\n")).join("\n\n");
      return [...d.charts.map((c, i) => f(`Image: ${c.title || `Chart ${i + 1}`} (.png)`, `${base}-${i + 1}.png`, () => chartPng(c))), f("Data (.csv)", `${base}.csv`, () => b(csv, "text/csv"))];
    }
  }
}
export { chartFromRanges };
