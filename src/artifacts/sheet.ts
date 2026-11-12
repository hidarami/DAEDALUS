import FormulaParser from "fast-formula-parser";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import type { Cell, ChartSpec, ChartType, SheetChart, Workbook } from "./types";

export const PALETTE = ["#B5502F", "#D97757", "#E8B49F", "#5E5D57", "#2F5D7C", "#8A5A12", "#4C6B3C"];
export const colName = (i: number) => { let s = "", n = i + 1; while (n > 0) { s = String.fromCharCode(65 + ((n - 1) % 26)) + s; n = Math.floor((n - 1) / 26); } return s; };
const colIndex = (s: string) => s.split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
export function parseRange(ref: string) {
  const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(ref.toUpperCase()); if (!m) return null;
  const c1 = colIndex(m[1]), r1 = Number(m[2]) - 1, c2 = m[3] ? colIndex(m[3]) : c1, r2 = m[4] ? Number(m[4]) - 1 : r1;
  return { c1: Math.min(c1, c2), c2: Math.max(c1, c2), r1: Math.min(r1, r2), r2: Math.max(r1, r2) };
}
const abs = (ref: string) => ref.toUpperCase().split(":").map(p => p.replace(/^([A-Z]+)(\d+)$/, "$$$1$$$2")).join(":");
export const isFormula = (c: Cell): c is string => typeof c === "string" && c.startsWith("=");
const isErr = (v: unknown): v is string => typeof v === "string" && /^#[A-Z0-9/!?]+$/.test(v);

/** Computed value of every cell, per sheet. Formulas are evaluated here, so previews and exports never depend on the AI's arithmetic. */
export type Computed = Cell[][][];
export function computeWorkbook(wb: Workbook): Computed {
  const byName = new Map(wb.sheets.map((s, i) => [s.name.toLowerCase(), i]));
  const memo = new Map<string, Cell>(), busy = new Set<string>(), deps = new FormulaParser.DepParser({});
  const norm = (v: unknown): Cell => {
    if (v instanceof FormulaParser.FormulaError) return v.toString();
    if (Array.isArray(v)) return norm((v as unknown[][])[0]?.[0] ?? null);
    if (typeof v === "number") return Number.isFinite(v) ? v : "#NUM!";
    return typeof v === "string" || typeof v === "boolean" ? v : v == null ? null : String(v);
  };
  /* The formula parser can't be re-entered, so every formula a cell depends on is computed first, outside any parse. */
  const value = (si: number, r: number, c: number): Cell => {
    const raw = wb.sheets[si]?.rows[r]?.[c] ?? null;
    if (!isFormula(raw)) return raw;
    const key = `${si}:${r}:${c}`; if (memo.has(key)) return memo.get(key)!;
    if (busy.has(key)) return "#CIRC!";
    busy.add(key); let out: Cell;
    try {
      const pos = { sheet: wb.sheets[si].name, row: r + 1, col: c + 1 };
      for (const d of deps.parse(raw.slice(1), pos, true)) {
        const ds = sheetOf(d.sheet ?? pos.sheet); if (ds === undefined) continue;
        const [r1, c1, r2, c2] = d.from && d.to ? [d.from.row, d.from.col, d.to.row, d.to.col] : [d.row!, d.col!, d.row!, d.col!];
        for (let i = r1; i <= Math.min(r2, r1 + 2000); i++) for (let j = c1; j <= Math.min(c2, c1 + 200); j++) if (isFormula(wb.sheets[ds]?.rows[i - 1]?.[j - 1] ?? null)) value(ds, i - 1, j - 1);
      }
      busy.add("parsing"); out = norm(parser.parse(raw.slice(1), pos)); busy.delete("parsing");
    } catch (e) { busy.delete("parsing"); out = (e as Error)?.message?.startsWith("#") ? (e as Error).message : "#ERROR!"; }
    busy.delete(key); memo.set(key, out); return out;
  };
  const read = (si: number, r: number, c: number): Cell => { const raw = wb.sheets[si]?.rows[r]?.[c] ?? null; return isFormula(raw) ? (memo.get(`${si}:${r}:${c}`) ?? "#REF!") : raw; };
  const sheetOf = (name?: string) => (name === undefined ? 0 : byName.get(name.toLowerCase()));
  const parser = new FormulaParser({
    onCell: ({ sheet, row, col }) => { const si = sheetOf(sheet); return si === undefined ? new FormulaParser.FormulaError("#REF!") : read(si, row - 1, col - 1); },
    onRange: ({ sheet, from, to }) => { const si = sheetOf(sheet); if (si === undefined) throw new FormulaParser.FormulaError("#REF!");
      return Array.from({ length: to.row - from.row + 1 }, (_, i) => Array.from({ length: to.col - from.col + 1 }, (_, j) => read(si, from.row - 1 + i, from.col - 1 + j))); },
  });
  return wb.sheets.map((s, si) => { const w = Math.max(0, ...s.rows.map(r => r.length)); return s.rows.map((_, r) => Array.from({ length: w }, (_, c) => value(si, r, c))); });
}

export const fmtCell = (v: Cell) => (typeof v === "number" ? (Number.isInteger(v) ? String(v) : String(Math.round(v * 10000) / 10000)) : v === null ? "" : String(v));
export function chartFromRanges(comp: Computed, si: number, ch: SheetChart): ChartSpec | null {
  const pick = (ref: string) => { const r = parseRange(ref); if (!r) return []; const out: Cell[] = []; for (let i = r.r1; i <= r.r2; i++) for (let j = r.c1; j <= r.c2; j++) out.push(comp[si]?.[i]?.[j] ?? null); return out; };
  const labels = pick(ch.labels).map(fmtCell); if (!labels.length) return null;
  const series = ch.series.map((s, k) => ({ name: s.name || `Series ${k + 1}`, values: labels.map((_, i) => { const v = pick(s.values)[i]; return typeof v === "number" ? v : null; }) }));
  return { type: ch.type, title: ch.title, labels, series };
}

/* ---------- Excel export: real formulas, cached values, native charts ---------- */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const NS = 'xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
function chartXml(sheet: string, ch: SheetChart) {
  const rg = parseRange(ch.labels), n = rg ? (rg.r2 - rg.r1 + 1) * (rg.c2 - rg.c1 + 1) : 0;
  const q = `'${sheet.replace(/'/g, "''")}'`, hex = (i: number) => PALETTE[i % PALETTE.length].slice(1);
  const ser = ch.series.map((s, i) => `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${esc(s.name || `Series ${i + 1}`)}</c:v></c:tx>`
    + (ch.type === "pie" || ch.type === "doughnut" ? "" : `<c:spPr>${ch.type === "line" ? `<a:ln w="28575"><a:solidFill><a:srgbClr val="${hex(i)}"/></a:solidFill></a:ln>` : `<a:solidFill><a:srgbClr val="${hex(i)}"/></a:solidFill>`}</c:spPr>`)
    + (ch.type === "line" ? '<c:marker><c:symbol val="none"/></c:marker>' : "")
    + (ch.type === "pie" || ch.type === "doughnut" ? Array.from({ length: n }, (_, k) => `<c:dPt><c:idx val="${k}"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${hex(k)}"/></a:solidFill></c:spPr></c:dPt>`).join("") : "")
    + `<c:cat><c:strRef><c:f>${q}!${abs(ch.labels)}</c:f></c:strRef></c:cat><c:val><c:numRef><c:f>${q}!${abs(s.values)}</c:f></c:numRef></c:val></c:ser>`).join("");
  const axes = '<c:axId val="111"/><c:axId val="222"/>';
  const plot = ch.type === "bar" ? `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${ser}<c:gapWidth val="80"/>${axes}</c:barChart>`
    : ch.type === "line" ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${ser}<c:marker val="1"/>${axes}</c:lineChart>`
    : ch.type === "pie" ? `<c:pieChart><c:varyColors val="1"/>${ser}<c:firstSliceAng val="0"/></c:pieChart>`
    : `<c:doughnutChart><c:varyColors val="1"/>${ser}<c:firstSliceAng val="0"/><c:holeSize val="55"/></c:doughnutChart>`;
  const ax = ch.type === "pie" || ch.type === "doughnut" ? "" : '<c:catAx><c:axId val="111"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:crossAx val="222"/></c:catAx><c:valAx><c:axId val="222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines/><c:crossAx val="111"/></c:valAx>';
  const title = ch.title ? `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:r><a:t>${esc(ch.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>` : '<c:autoTitleDeleted val="1"/>';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace ${NS}><c:chart>${title}<c:plotArea><c:layout/>${plot}${ax}</c:plotArea><c:legend><c:legendPos val="b"/></c:legend><c:plotVisOnly val="1"/></c:chart></c:chartSpace>`;
}
const anchor = (n: number, row: number) => `<xdr:twoCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>8</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row + 16}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${n + 1}" name="Chart ${n}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId${n}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;

async function addCharts(buf: ArrayBuffer | Uint8Array, wb: Workbook) {
  const zip = await JSZip.loadAsync(buf); let ct = await zip.file("[Content_Types].xml")!.async("string"), chartNo = 0, drawNo = 0;
  for (const [si, s] of wb.sheets.entries()) {
    if (!s.charts.length) continue;
    const path = `xl/worksheets/sheet${si + 1}.xml`, f = zip.file(path); if (!f) continue;
    drawNo++; const dRels: string[] = [], anchors: string[] = [];
    s.charts.forEach((ch, k) => {
      chartNo++; zip.file(`xl/charts/chart${chartNo}.xml`, chartXml(s.name, ch));
      ct = ct.replace("</Types>", `<Override PartName="/xl/charts/chart${chartNo}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>`);
      dRels.push(`<Relationship Id="rId${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartNo}.xml"/>`);
      anchors.push(anchor(k + 1, s.rows.length + 2 + k * 18));
    });
    zip.file(`xl/drawings/drawing${drawNo}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${anchors.join("")}</xdr:wsDr>`);
    zip.file(`xl/drawings/_rels/drawing${drawNo}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${dRels.join("")}</Relationships>`);
    ct = ct.replace("</Types>", `<Override PartName="/xl/drawings/drawing${drawNo}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`);
    const relPath = `xl/worksheets/_rels/sheet${si + 1}.xml.rels`, rel = `<Relationship Id="rIdDraw${drawNo}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawNo}.xml"/>`;
    const old = zip.file(relPath);
    zip.file(relPath, old ? (await old.async("string")).replace("</Relationships>", `${rel}</Relationships>`) : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel}</Relationships>`);
    zip.file(path, (await f.async("string")).replace("</worksheet>", `<drawing r:id="rIdDraw${drawNo}"/></worksheet>`));
  }
  zip.file("[Content_Types].xml", ct);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function workbookToXlsx(wb: Workbook, title: string, opts: { cache?: boolean } = {}): Promise<Blob> {
  const comp = computeWorkbook(wb), x = new ExcelJS.Workbook(); x.title = title; x.creator = "Workspace";
  wb.sheets.forEach((s, si) => {
    const ws = x.addWorksheet(s.name), widths: number[] = [];
    s.rows.forEach((row, r) => row.forEach((cell, c) => {
      if (cell === null || cell === "") return;
      const xc = ws.getCell(r + 1, c + 1), v = comp[si][r][c];
      if (isFormula(cell)) xc.value = opts.cache === false ? { formula: cell.slice(1) } as ExcelJS.CellFormulaValue : { formula: cell.slice(1), result: isErr(v) ? { error: v as ExcelJS.ErrorValue } : (v as number | string | boolean) ?? undefined } as ExcelJS.CellFormulaValue;
      else xc.value = cell;
      widths[c] = Math.max(widths[c] ?? 8, Math.min(48, String(isFormula(cell) ? fmtCell(v) : cell).length + 3));
    }));
    widths.forEach((w, c) => { ws.getColumn(c + 1).width = w; });
    if (s.rows.length > 1 && s.rows[0].length && s.rows[0].every(v => typeof v === "string" && !isFormula(v))) { ws.getRow(1).font = { bold: true }; ws.views = [{ state: "frozen", ySplit: 1 }]; }
  });
  const buf = await x.xlsx.writeBuffer();
  const out = wb.sheets.some(s => s.charts.length) ? await addCharts(buf as ArrayBuffer, wb) : buf as ArrayBuffer;
  return new Blob([out as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
export const sheetCsv = (comp: Computed, si = 0) => comp[si].map(r => r.map(v => { const t = fmtCell(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(",")).join("\n");
export type { ChartType };
