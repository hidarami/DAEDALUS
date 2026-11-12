// Spreadsheet engine + Excel export check. Run: npx tsx scripts/sheet-test.ts   (uses LibreOffice and openpyxl to verify independently)
import { writeFileSync } from "node:fs";
import { parseWorkbook } from "../src/artifacts/types";
import { computeWorkbook, workbookToXlsx } from "../src/artifacts/sheet";
const ok = (c: boolean, m: string) => { console.log(c ? "PASS" : "FAIL", m); if (!c) process.exitCode = 1; };
const content = JSON.stringify({ sheets: [
  { name: "Budget", rows: [["Item", "Cost", "Share"], ["Rent", 1200, "=B2/$B$6"], ["Food", 450.5, "=B3/$B$6"], ["Transport", 120, "=B4/$B$6"], ["Savings", "=B2*0.1", "=B5/$B$6"], ["Total", "=SUM(B2:B5)", "=SUM(C2:C5)"], ["Average", "=AVERAGE(B2:B5)", ""], ["Bad", "=1/0", ""], ["From Summary", "=Summary!B2*2", ""], ["Label", '=IF(B6>1500,"High","Low")', ""]],
    charts: [{ type: "bar", title: "Costs", labels: "A2:A5", series: [{ name: "Cost", values: "B2:B5" }] }, { type: "pie", title: "Share", labels: "A2:A5", series: [{ name: "Share", values: "C2:C5" }] }] },
  { name: "Summary", rows: [["Metric", "Value"], ["Months", 12]] }] });
const wb = parseWorkbook(content)!; ok(!!wb && wb.sheets.length === 2 && wb.sheets[0].charts.length === 2, "workbook parsed with 2 charts");
const c = computeWorkbook(wb)[0];
ok(c[5][1] === 1200 + 450.5 + 120 + 120, `SUM = ${c[5][1]}`); ok(Math.abs((c[1][2] as number) - 1200 / 1890.5) < 1e-9, "absolute-ref share"); ok(c[6][1] === 1890.5 / 4, "AVERAGE");
ok(c[7][1] === "#DIV/0!", `error value: ${c[7][1]}`); ok(c[8][1] === 24, `cross-sheet ref = ${c[8][1]}`); ok(c[9][1] === "High", `IF text = ${c[9][1]}`);
writeFileSync("/tmp/test_cached.xlsx", Buffer.from(await (await workbookToXlsx(wb, "Budget")).arrayBuffer()));
writeFileSync("/tmp/test_nocache.xlsx", Buffer.from(await (await workbookToXlsx(wb, "Budget", { cache: false })).arrayBuffer()));
console.log("written");
