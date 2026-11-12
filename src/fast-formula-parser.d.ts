declare module "fast-formula-parser" {
  export class FormulaError extends Error { constructor(name: string, msg?: string); toString(): string }
  export default class FormulaParser {
    static FormulaError: typeof FormulaError;
    static DepParser: new (config: object) => { parse(formula: string, position: { sheet?: string; row: number; col: number }, ignoreError?: boolean): { sheet?: string; row?: number; col?: number; from?: { row: number; col: number }; to?: { row: number; col: number } }[] };
    constructor(config: {
      onCell?: (ref: { sheet?: string; row: number; col: number }) => unknown;
      onRange?: (ref: { sheet?: string; from: { row: number; col: number }; to: { row: number; col: number } }) => unknown[][];
    });
    parse(formula: string, position: { sheet?: string; row: number; col: number }, allowReturnArray?: boolean): unknown;
  }
}
