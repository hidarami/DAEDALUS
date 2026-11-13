// Inline visual parsing + calculator engine. Run: npx tsx scripts/visual-test.ts
import { splitArtifacts, parseSteps, parseCalc, parseDashboard, validate } from "../src/artifacts/types";
import { makeCalc, fmtOut } from "../src/artifacts/calc";
const ok = (c: boolean, m: string) => { console.log(c ? "PASS" : "FAIL", m); if (!c) process.exitCode = 1; };
const reply = `Mitosis has four stages.\n<visual type="steps" title="Mitosis">{"basis":"source","steps":[{"title":"Prophase","text":"Chromosomes condense.","svg":"<svg viewBox='0 0 10 10'><circle cx='5' cy='5' r='4'/></svg>"},{"title":"Metaphase","text":"Chromosomes line up."}]}</visual>\nNow a file:\n<artifact type="document" title="Reviewer">\n# Notes\n</artifact>\nDone.`;
const s = splitArtifacts(reply); const kinds = s.map(x => x.t);
ok(JSON.stringify(kinds) === '["text","visual","text","artifact","text"]', `visual and artifact told apart: ${kinds.join(",")}`);
ok(s[1].t === "visual" && s[1].idx === 0 && s[3].t === "artifact" && s[3].idx === 1, "blocks share one running index");
const half = splitArtifacts('Look:\n<visual type="chart" ti'); ok(half[1].t === "visual" && !(half[1] as { complete: boolean }).complete, "half-typed <visual tag is hidden while streaming");
const st = parseSteps((s[1] as { content: string }).content)!; ok(st.steps.length === 2 && st.basis === "source" && !!st.steps[0].svg && !st.steps[1].svg, "steps parsed, svg kept");
ok(parseSteps('{"steps":[{"title":"A","text":"b","svg":"<svg><script>alert(1)</script></svg>"},{"title":"B","text":"c"}]}')!.steps[0].svg === undefined, "svg with a script is dropped");
ok(parseSteps('{"steps":[{"title":"Only one","text":"x"}]}') === null, "one step is not a step-by-step");
const calc = parseCalc(JSON.stringify({ title: "Savings", inputs: [{ id: "monthly", label: "Monthly", min: 0, max: 1000, step: 50, value: 300, unit: "$" }, { id: "years", label: "Years", min: 1, max: 30, value: 5 }, { id: "bad", min: 5, max: 1 }, { id: "A1", min: 0, max: 5 }],
  outputs: [{ label: "Saved", formula: "=monthly*12*years", prefix: "$" }, { label: "Rounded growth", formula: "ROUND(monthly*1.05^years,1)" }, { label: "Oops", formula: "=monthly/0" }] }))!;
ok(calc.inputs.length === 2, `invalid inputs dropped (kept ${calc.inputs.map(i => i.id)})`);
const run = makeCalc(calc); let r = run({ monthly: 300, years: 5 });
ok(r[0] === 18000, `formula with named inputs = ${r[0]}`); ok(r[1] === 382.9, `function + exponent = ${r[1]}`); ok(r[2] === "#DIV/0!" || r[2] === "n/a", `error shown safely: ${r[2]}`);
r = run({ monthly: 500, years: 10 }); ok(r[0] === 60000, `recomputes on new inputs = ${r[0]}`); ok(fmtOut(60000, { prefix: "$" }) === "$60,000", "formatting");
ok(parseDashboard('{"basis":"estimate","labels":["a"],"series":[{"name":"s","values":[1]}]}')?.basis === "estimate", "chart basis parsed");
ok(validate("calculator", "{}") !== null && validate("steps", "[]") !== null && validate("code", "x = 1") === null, "validate() covers new kinds");
