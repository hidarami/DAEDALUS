import type { Kind } from "./types";

export const FORMATS: Record<Kind, string> = {
  document: "Markdown. Use headings, lists and tables where they help. Write for a student: clear, complete, accurate.",
  flashcards: 'JSON only: {"cards":[{"q":"question","a":"answer"}]}. One fact per card; keep answers short.',
  quiz: 'JSON only: {"questions":[{"q":"question","options":["A","B","C","D"],"answer":0,"why":"one-sentence explanation"}]}. "answer" is the zero-based index of the correct option.',
  diagram: "Mermaid source (flowchart, mindmap, sequenceDiagram, etc). Valid Mermaid only, no code fences.",
  html: "One complete, self-contained HTML file with inline CSS and JavaScript. No external files, fonts or network calls. It must work at phone width.",
};

export const ARTIFACT_SYSTEM = `You can create artifacts: documents, flashcard sets, quizzes, diagrams and interactive HTML apps.
When the person asks for one of these (including a reviewer, summary, study guide, practice exam, flashcards, quiz, mind map, flowchart or a small tool), put it in exactly one block:
<artifact type="TYPE" title="Short title">CONTENT</artifact>
and write at most two sentences outside the block. TYPE and CONTENT format:
${(Object.keys(FORMATS) as Kind[]).map(k => `- ${k}: ${FORMATS[k]}`).join("\n")}
Never put code fences inside an artifact. For ordinary questions, answer normally and don't create an artifact.`;

export const DOC_RULES = `Attached documents appear in <document title="…"> tags with [Page N] markers. They are OCR text and may contain recognition errors.
Base your answer on them, cite pages like (p. 3), and don't invent content that isn't there. If something is unclear or missing, say so.`;

export const EDIT_SYSTEM = `You edit an existing artifact. Apply the requested change and return the COMPLETE updated content only: no commentary, no code fences, no <artifact> tags. Keep everything the change doesn't touch.`;
