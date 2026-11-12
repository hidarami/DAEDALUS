import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType } from "docx";
import { marked, type Token, type Tokens } from "marked";
import type { Card, Question } from "./types";

/** Phone: write to cache and open the share sheet (Save to Files, Drive, email…). Browser: normal download. */
export async function saveFile(name: string, blob: Blob) {
  if (Capacitor.isNativePlatform()) {
    const data = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
    const f = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
    await Share.share({ title: name, files: [f.uri] });
  } else {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
}
export const safeName = (t: string) => t.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "artifact";

const csvCell = (s: string) => `"${s.replace(/"/g, '""')}"`;
export const cardsCsv = (cards: Card[]) => cards.map(c => `${csvCell(c.q)},${csvCell(c.a)}`).join("\n");
export const quizMarkdown = (title: string, qs: Question[]) =>
  `# ${title}\n\n` + qs.map((q, i) => `${i + 1}. ${q.q}\n${q.options.map((o, k) => `   ${String.fromCharCode(97 + k)}) ${o}`).join("\n")}`).join("\n\n")
  + `\n\n## Answer key\n\n` + qs.map((q, i) => `${i + 1}. ${String.fromCharCode(97 + q.answer)}${q.why ? ` (${q.why})` : ""}`).join("\n");
export const cardsMarkdown = (title: string, cards: Card[]) => `# ${title}\n\n` + cards.map(c => `**${c.q}**\n\n${c.a}`).join("\n\n---\n\n");

/* Markdown to Word */
const inline = (tokens: Token[] | undefined, st: { bold?: boolean; italics?: boolean } = {}): TextRun[] =>
  (tokens ?? []).flatMap((t): TextRun[] => {
    if (t.type === "strong") return inline((t as Tokens.Strong).tokens, { ...st, bold: true });
    if (t.type === "em") return inline((t as Tokens.Em).tokens, { ...st, italics: true });
    if (t.type === "link") return inline((t as Tokens.Link).tokens, st);
    if (t.type === "br") return [new TextRun({ break: 1 })];
    if (t.type === "codespan") return [new TextRun({ text: (t as Tokens.Codespan).text, font: "Courier New", ...st })];
    const nested = (t as { tokens?: Token[] }).tokens;
    if (nested) return inline(nested, st);
    return [new TextRun({ text: (t as { text?: string }).text ?? t.raw, ...st })];
  });
const H = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];
type Block = Paragraph | Table;
function blocks(tokens: Token[], level = 0): Block[] {
  return tokens.flatMap((t): Block[] => {
    switch (t.type) {
      case "heading": return [new Paragraph({ heading: H[Math.min((t as Tokens.Heading).depth, 6) - 1], children: inline((t as Tokens.Heading).tokens) })];
      case "paragraph": return [new Paragraph({ spacing: { after: 120 }, children: inline((t as Tokens.Paragraph).tokens) })];
      case "list": {
        const l = t as Tokens.List;
        return l.items.flatMap((it, n): Block[] => it.tokens.flatMap((c): Block[] =>
          c.type === "list" ? blocks([c], level + 1)
          : c.type === "text" ? [new Paragraph({ ...(l.ordered ? { indent: { left: 360 * (level + 1) } } : { bullet: { level: Math.min(level, 3) } }),
              children: [...(l.ordered ? [new TextRun(`${Number(l.start || 1) + n}. `)] : []), ...inline((c as Tokens.Text).tokens ?? [c])] })]
          : blocks([c], level)));
      }
      case "blockquote": return blocks((t as Tokens.Blockquote).tokens).map(b => b);
      case "code": return (t as Tokens.Code).text.split("\n").map(line => new Paragraph({ children: [new TextRun({ text: line || " ", font: "Courier New", size: 20 })] }));
      case "table": {
        const tb = t as Tokens.Table, row = (cells: Tokens.TableCell[], head: boolean) => new TableRow({ children: cells.map(c => new TableCell({ children: [new Paragraph({ children: inline(c.tokens, { bold: head }) })] })) });
        return [new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [row(tb.header, true), ...tb.rows.map(r => row(r, false))] })];
      }
      default: return [];
    }
  });
}
export async function markdownToDocx(md: string): Promise<Blob> {
  const doc = new Document({ sections: [{ children: blocks(marked.lexer(md)) }] });
  return Packer.toBlob(doc);
}
