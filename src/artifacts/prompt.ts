import type { Kind } from "./types";

export const FORMATS: Record<Kind, string> = {
  document: "Markdown. Use headings, lists and tables where they help. Write for a student: clear, complete, accurate. Prefer short sections with descriptive headings.",
  flashcards: 'JSON only: {"cards":[{"q":"question","a":"answer"}]}. One fact per card; keep answers short.',
  quiz: 'JSON only: {"questions":[{"q":"question","options":["A","B","C","D"],"answer":0,"why":"one-sentence explanation"}]}. "answer" is the zero-based index of the correct option.',
  diagram: "Mermaid source (flowchart, mindmap, sequenceDiagram, etc). Valid Mermaid only, no code fences. Aim for a clear hierarchy, short node labels and meaningful groups.",
  html: "One complete, self-contained HTML file with inline CSS and JavaScript. No external files, fonts or network calls. It must work at phone width.",
  spreadsheet: 'JSON only: {"sheets":[{"name":"Budget","rows":[["Item","Cost"],["Rent",1200],["Total","=SUM(B2:B2)"]],"charts":[{"type":"bar","title":"Costs","labels":"A2:A2","series":[{"name":"Cost","values":"B2:B2"}]}]}]}. Row 1 holds headers. Cells are text, numbers, or formulas written as strings starting with "=" using standard Excel functions and A1 references. Always use a formula where a value is calculated; never type a computed number. "charts" is optional (type: bar, line, area, radar, pie or doughnut; labels and values are A1 ranges on that sheet).',
  presentation: 'JSON only: {"slides":[{"layout":"title","title":"...","subtitle":"..."}]}. Layouts: "title" (title, subtitle), "section" (title), "bullets" (title, bullets: up to 6 short strings), "two-column" (title, bullets, right: strings), "stats" (title, stats: up to 4 of {"value","label"}), "chart" (title, chart: {"type":"bar|line|area|radar|pie|doughnut","labels":[],"series":[{"name":"","values":[]}]}). Any slide may have "notes" (speaker notes). Start with a title slide. Keep text short. Do not invent statistics.',
  chart: `JSON only: {"title":"","kpis":[{"label":"","value":"","note":""}],"charts":[{"type":"bar|line|area|radar|pie|doughnut","title":"","labels":[],"series":[{"name":"","values":[]}],"unit":""}]}. "kpis" is optional; one chart is usually enough, and two only when they compare different things.`,
  steps: `JSON only: {"steps":[{"title":"Prophase","text":"One or two plain sentences.","svg":"<svg viewBox='0 0 200 120'>…</svg>"}]}. 3 to 8 steps. "svg" is an optional simple illustration (shapes only, no text, no scripts, no external links).`,
  calculator: `JSON only: {"title":"","inputs":[{"id":"monthly","label":"Monthly saving","min":0,"max":2000,"step":50,"value":300,"unit":"$"}],"outputs":[{"label":"After the period","formula":"=monthly*12*years","prefix":"$","decimals":0}]}. Formulas use Excel functions and the input ids as names. Up to 6 inputs. Ids are letters, digits and underscores, and must not look like a cell such as A1.`,
  code: "The file's raw source code, nothing else. Set the artifact title to the filename, for example main.py.",
};
const VIS: Kind[] = ["chart", "diagram", "steps", "flashcards", "quiz", "calculator"], FILES: Kind[] = ["document", "spreadsheet", "presentation", "html", "code"];
const list = (ks: Kind[]) => ks.map(k => `- ${k}: ${FORMATS[k]}`).join("\n");

/** Visuals explain inside a reply. Artifacts are files. The split mirrors how people use them: you read a visual, you keep a file. */
export const blockInstructions = (visuals: boolean) => `Your replies are text, and may contain two kinds of block.
${visuals ? `
1. VISUALS appear inside your reply and explain something. Use one only when it teaches better than words: a process, a structure, a comparison, real data, or something the person can adjust. At most two per reply. Never for decoration. Make it worth looking at: lead with the number or comparison that matters, keep series and labels short, use a chart type that fits the data (bar for comparison, line/area for change over time, radar for profiles, pie/doughnut only for parts of a whole), and write steps that build on each other. Write it where it belongs in the text, as:
<visual type="TYPE" title="Short title">CONTENT</visual>
Visual types:
${list(VIS)}
Use a quiz or flashcards visual when asked to quiz or test the person or to make flashcards. A visual is not a file.
` : "\n1. Do not use visuals unless the person explicitly asks for one. Explain in text.\n"}
2. ARTIFACTS are files the person will keep or use elsewhere. Create one only when they ask for a file, or for something that is one: a document, report, reviewer, summary, study guide, spreadsheet, slide deck, web app or code file. Write at most two sentences outside it:
<artifact type="TYPE" title="Short title">CONTENT</artifact>
Artifact types:
${list(FILES)}
Never put code fences inside a block. For ordinary questions, just answer.`;

export const DOC_RULES = `Attached documents appear in <document title="…"> tags with [Page N] markers. They are OCR text and may contain recognition errors.
Base your answer on them, cite pages like (p. 3), and don't invent content that isn't there. If something is unclear or missing, say so.`;

export const EDIT_SYSTEM = `You edit an existing artifact. Apply the requested change and return the COMPLETE updated content only: no commentary, no code fences, no <artifact> tags. Keep everything the change doesn't touch.`;
