import FormulaParser from "fast-formula-parser";
import type { Calc } from "./types";

/** Evaluates a calculator's output formulas. Inputs are mapped onto hidden cells because the parser resolves names to cell references. */
export function makeCalc(c: Calc) {
  const index = new Map(c.inputs.map((i, k) => [i.id, k + 1])); let current: number[] = [];
  const parser = new FormulaParser({ onCell: ({ row }) => current[row - 1] ?? 0, onRange: () => [[0]] });
  const names = [...index.keys()].sort((a, b) => b.length - a.length);
  const prepared = c.outputs.map(o => names.reduce((f, id) => f.replace(new RegExp(`\\b${id}\\b(?!\\s*\\()`, "g"), `A${index.get(id)}`), o.formula));
  return (values: Record<string, number>): (number | string)[] => {
    current = c.inputs.map(i => values[i.id] ?? i.value);
    return prepared.map(f => {
      try { const v = parser.parse(f, { row: 1, col: 1 }); return typeof v === "number" && Number.isFinite(v) ? v : String(v); } catch { return "n/a"; }
    });
  };
}
export const fmtOut = (v: number | string, o: { prefix?: string; suffix?: string; decimals?: number }) =>
  typeof v === "number" ? `${o.prefix ?? ""}${v.toLocaleString(undefined, { maximumFractionDigits: o.decimals ?? 2, minimumFractionDigits: o.decimals ?? 0 })}${o.suffix ?? ""}` : "n/a";
