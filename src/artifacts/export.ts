import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType,
  AlignmentType, BorderStyle, ExternalHyperlink, Footer, Header, PageNumber, ShadingType,
  convertInchesToTwip, LevelFormat, UnderlineType,
} from "docx";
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

/* ---------- Markdown to a designed Word document ---------- */

const INK = "141413", MUTED = "5E5D57", ACCENT = "B5502F", LINE = "E3E0D5", WASH = "F6F2E9", HEAD = "F5E1D8";
const SERIF = "Georgia", SANS = "Calibri", MONO = "Consolas";
const border = (color = LINE, size = 4) => ({ style: BorderStyle.SINGLE, size, color });
const BODY = 24; // half-points: 12 pt body, the smallest text in the document
type RunStyle = { font?: string; size?: number; color?: string; bold?: boolean; italics?: boolean; strike?: boolean };
const BASE: RunStyle = { font: SANS, size: BODY, color: INK };

type Inline = TextRun | ExternalHyperlink;
const inline = (tokens: Token[] | undefined, st: RunStyle = BASE): Inline[] =>
  (tokens ?? []).flatMap((t): Inline[] => {
    if (t.type === "strong") return inline((t as Tokens.Strong).tokens, { ...st, bold: true });
    if (t.type === "em") return inline((t as Tokens.Em).tokens, { ...st, italics: true });
    if (t.type === "del") return inline((t as Tokens.Del).tokens, { ...st, strike: true });
    if (t.type === "codespan") return [new TextRun({ ...st, text: (t as Tokens.Codespan).text, font: MONO, size: BODY, shading: { type: ShadingType.CLEAR, fill: WASH } })];
    if (t.type === "link") {
      const l = t as Tokens.Link, label = (l.tokens ?? []).map(x => ("raw" in x ? x.raw : "")).join("") || l.href;
      return [new ExternalHyperlink({ link: l.href, children: [new TextRun({ ...st, text: label, color: ACCENT, underline: { type: UnderlineType.SINGLE } })] })];
    }
    if (t.type === "br") return [new TextRun({ break: 1 })];
    if (t.type === "html") return [];
    const nested = (t as { tokens?: Token[] }).tokens;
    if (nested) return inline(nested, st);
    return [new TextRun({ ...st, text: (t as { text?: string }).text ?? t.raw })];
  });

const heading = (tokens: Token[], depth: number) => {
  const sizes = [48, 36, 30, 26, 24, 24]; // 24 / 18 / 15 / 13 / 12 / 12 pt
  const levels = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];
  const d = Math.min(depth, 6) - 1;
  return new Paragraph({
    heading: levels[d], children: inline(tokens, { ...BASE, font: SERIF, size: sizes[d], color: INK, bold: true }),
    spacing: { before: d === 0 ? 360 : 280, after: d === 0 ? 180 : 120, line: 264 },
    ...(d === 0 ? { border: { bottom: border(ACCENT, 8) }, } : {}),
  });
};

const rule = () => new Paragraph({ children: [], spacing: { before: 140, after: 200 }, border: { bottom: border(LINE, 6) } });

const listItem = (l: Tokens.List, item: Tokens.ListItem, level: number, index: number) => {
  const body = (item.tokens ?? []).flatMap((c): Inline[] => {
    if (c.type === "text") return inline((c as Tokens.Text).tokens ?? [c], BASE);
    return inline([c], BASE);
  });
  return new Paragraph({
    children: body,
    ...(l.ordered ? { numbering: { reference: "steps", level: Math.min(level, 2) } } : { bullet: { level: Math.min(level, 2) } }),
    spacing: { after: 80, line: 264 },
  });
};

const table = (t: Tokens.Table) => {
  const cell = (children: Token[], head: boolean) => new TableCell({
    children: [new Paragraph({ children: inline(children, { ...BASE, bold: head }), spacing: { after: 0, line: 252 } })],
    ...(head ? { shading: { type: ShadingType.CLEAR, fill: HEAD } } : {}),
  });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: border(), bottom: border(), left: border(), right: border(), insideHorizontal: border(), insideVertical: border() },
    rows: [
      new TableRow({ tableHeader: true, children: t.header.map(c => cell(c.tokens, true)) }),
      ...t.rows.map(r => new TableRow({ children: r.map(c => cell(c.tokens, false)) })),
    ],
  });
};

const blocks = (tokens: Token[], level = 0): (Paragraph | Table)[] =>
  tokens.flatMap((t): (Paragraph | Table)[] => {
    switch (t.type) {
      case "heading": return [heading((t as Tokens.Heading).tokens, (t as Tokens.Heading).depth)];
      case "paragraph": return [new Paragraph({ children: inline((t as Tokens.Paragraph).tokens), spacing: { after: 180, line: 276 } })];
      case "list": {
        const l = t as Tokens.List;
        return l.items.flatMap((it, n) => [
          ...(it.tokens ?? []).filter(c => c.type !== "list").length ? [listItem(l, it, level, n)] : [],
          ...blocks((it.tokens ?? []).filter(c => c.type === "list"), level + 1),
        ]);
      }
      case "blockquote": {
        const quote = (t as Tokens.Blockquote).tokens;
        return quote.map(tok => new Paragraph({
          children: inline((tok as { tokens?: Token[] }).tokens ?? [tok], { ...BASE, italics: true, color: MUTED }),
          indent: { left: 360 }, spacing: { after: 160, line: 276 },
          border: { left: border(ACCENT, 12) },
        }));
      }
      case "code": {
        const lines = (t as Tokens.Code).text.split("\n");
        return [new Paragraph({
          children: lines.map((line, i) => new TextRun({ text: line || " ", font: MONO, size: BODY, color: INK, break: i ? 1 : 0 })),
          shading: { type: ShadingType.CLEAR, fill: WASH }, spacing: { before: 120, after: 200, line: 240 },
          border: { top: border(WASH), bottom: border(WASH), left: border(WASH), right: border(WASH) },
        })];
      }
      case "table": return [table(t as Tokens.Table)];
      case "hr": return [rule()];
      default: return [];
    }
  });

export async function markdownToDocx(md: string, title = "Document"): Promise<Blob> {
  const doc = new Document({
    creator: "DAEDALUS",
    title,
    description: "Exported from DAEDALUS",
    styles: {
      default: { document: { run: { font: SANS, size: BODY, color: INK }, paragraph: { spacing: { line: 276, after: 160 } } } },
    },
    numbering: {
      config: [{
        reference: "steps",
        levels: [0, 1, 2].map(l => ({
          level: l, format: LevelFormat.DECIMAL, text: `%${l + 1}.`, alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 360 * (l + 1), hanging: 200 } } },
        })),
      }],
    },
    sections: [{
      properties: { page: { margin: { top: convertInchesToTwip(1), right: convertInchesToTwip(1), bottom: convertInchesToTwip(1), left: convertInchesToTwip(1) } } },
      headers: {
        default: new Header({ children: [new Paragraph({
          children: [new TextRun({ text: title, ...BASE, color: MUTED })],
          spacing: { after: 0 }, border: { bottom: border(LINE, 4) },
        })] }),
      },
      footers: {
        default: new Footer({ children: [new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: "Page ", ...BASE, color: MUTED }),
            new TextRun({ children: [PageNumber.CURRENT], ...BASE, color: MUTED }),
            new TextRun({ text: " of ", ...BASE, color: MUTED }),
            new TextRun({ children: [PageNumber.TOTAL_PAGES], ...BASE, color: MUTED }),
          ],
        })] }),
      },
      children: blocks(marked.lexer(md)),
    }],
  });
  return Packer.toBlob(doc);
}
