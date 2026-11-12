import type { Kind } from "./types";

export const FORMATS: Record<Kind, string> = {
  document: "Markdown. Use headings, lists and tables where they help. Write for a student: clear, complete, accurate.",
  flashcards: 'JSON only: {"cards":[{"q":"question","a":"answer"}]}. One fact per card; keep answers short.',
  quiz: 'JSON only: {"questions":[{"q":"question","options":["A","B","C","D"],"answer":0,"why":"one-sentence explanation"}]}. "answer" is the zero-based index of the correct option.',
  diagram: "Mermaid source (flowchart, mindmap, sequenceDiagram, etc). Valid Mermaid only, no code fences.",
  spreadsheet: 'JSON only: {"sheets":[{"name":"Budget","rows":[["Item","Cost"],["Rent",1200],["Total","=SUM(B2:B2)"]],"charts":[{"type":"bar","title":"Costs","labels":"A2:A2","series":[{"name":"Cost","values":"B2:B2"}]}]}]}. Row 1 holds headers. Cells are text, numbers, or formulas written as strings starting with "=" using standard Excel functions and A1 references. Always use a formula where a value is calculated; never type a computed number. "charts" is optional (type: bar, line, pie or doughnut; labels and values are A1 ranges on that sheet).',
  presentation: 'JSON only: {"slides":[{"layout":"title","title":"...","subtitle":"..."}]}. Layouts: "title" (title, subtitle), "section" (title), "bullets" (title, bullets: up to 6 short strings), "two-column" (title, bullets, right: strings), "stats" (title, stats: up to 4 of {"value","label"}), "chart" (title, chart: {"type":"bar|line|pie|doughnut","labels":[],"series":[{"name":"","values":[]}]}). Any slide may have "notes" (speaker notes). Start with a title slide. Keep text short. Do not invent statistics.',
  chart: 'JSON only: {"title":"Dashboard title","kpis":[{"label":"","value":"","note":""}],"charts":[{"type":"bar|line|pie|doughnut","title":"","labels":[],"series":[{"name":"","values":[]}],"unit":""}]}. "kpis" is optional; one chart is fine. Use only numbers from the person\'s data or documents. If you must estimate a number, say so in the chart title or a KPI note.',
  html: "One complete, self-contained HTML file with inline CSS and JavaScript. No external files, fonts or network calls. It must work at phone width.",
};

export const ARTIFACT_SYSTEM = `You can create artifacts: documents, flashcard sets, quizzes, diagrams, interactive HTML apps, spreadsheets, presentations, and charts or dashboards.
When the person asks for one of these (including a reviewer, summary, study guide, practice exam, flashcards, quiz, mind map, flowchart, budget or calculation table, slide deck, chart, dashboard, or a small tool), put it in exactly one block:
<artifact type="TYPE" title="Short title">CONTENT</artifact>
and write at most two sentences outside the block. TYPE and CONTENT format:
${(Object.keys(FORMATS) as Kind[]).map(k => `- ${k}: ${FORMATS[k]}`).join("\n")}
Never put code fences inside an artifact. For ordinary questions, answer normally and don't create an artifact.`;

export const DOC_RULES = `Attached documents appear in <document title="…"> tags with [Page N] markers. They are OCR text and may contain recognition errors.
Base your answer on them, cite pages like (p. 3), and don't invent content that isn't there. If something is unclear or missing, say so.`;

export const EDIT_SYSTEM = `You edit an existing artifact. Apply the requested change and return the COMPLETE updated content only: no commentary, no code fences, no <artifact> tags. Keep everything the change doesn't touch.`;
