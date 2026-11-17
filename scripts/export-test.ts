// Export quality check. Run: npx tsx scripts/export-test.ts
// Writes tmp/export-test.docx and tmp/export-test.pptx for scripts/check-office.py.
import { mkdirSync, writeFileSync } from "node:fs";
import { markdownToDocx } from "../src/artifacts/export";
import { deckToPptx } from "../src/artifacts/deck";
import { parseDeck } from "../src/artifacts/types";

const md = `# The Cell Cycle

Cells grow, copy their DNA, and divide. This is a short, structured example used to check that a Word export is designed rather than dumped.

## Why it matters

- Growth happens in **interphase**.
- DNA is copied during *S phase*.
- Division is called \`mitosis\`.

> Interphase is the longest part of the cycle, and the part students most often forget.

1. G1: the cell grows.
2. S: DNA is copied.
3. G2: final checks.
4. M: mitosis divides the cell.

### A small table

| Phase | What happens | Typical time |
| --- | --- | --- |
| G1 | Growth | 11 h |
| S | DNA copied | 8 h |
| G2 | Checks | 4 h |
| M | Division | 1 h |

\`\`\`js
const phases = ["G1", "S", "G2", "M"];
\`\`\`

Read more at [the study guide](https://example.com/cell-cycle).

---

Made with DAEDALUS.`;

const content = JSON.stringify({ slides: [
  { layout: "title", title: "The Cell Cycle", subtitle: "From growth to division, in four steps" },
  { layout: "bullets", title: "Four stages", bullets: ["G1: the cell grows", "S: DNA is copied", "G2: final checks", "M: mitosis divides the cell"], notes: "Say: interphase is the longest." },
  { layout: "stats", title: "Key numbers", stats: [{ value: "90%", label: "of a cell's life is spent in interphase" }, { value: "4", label: "main stages of mitosis" }, { value: "2", label: "identical daughter cells" }] },
  { layout: "chart", title: "Time in each phase", chart: { type: "bar", labels: ["G1", "S", "G2", "M"], series: [{ name: "Hours", values: [11, 8, 4, 1] }] } },
  { layout: "two-column", title: "Compare", bullets: ["Mitosis", "One division"], right: ["Meiosis", "Two divisions"] },
  { layout: "section", title: "Check yourself" }] });

mkdirSync("tmp", { recursive: true });
writeFileSync("tmp/export-test.docx", Buffer.from(await (await markdownToDocx(md, "The Cell Cycle")).arrayBuffer()));
const deck = parseDeck(content)!;
writeFileSync("tmp/export-test.pptx", Buffer.from(await (await deckToPptx(deck, "The Cell Cycle")).arrayBuffer()));
console.log("wrote tmp/export-test.docx and tmp/export-test.pptx");
