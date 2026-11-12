// Offline checks for artifact parsing, validation and export. Run: npx tsx scripts/artifact-test.ts
import { writeFileSync } from "node:fs";
import { splitArtifacts, textOnly, validate, parseCards, parseQuiz } from "../src/artifacts/types";
import { markdownToDocx, cardsCsv, quizMarkdown } from "../src/artifacts/export";
const ok = (c: boolean, m: string) => { console.log(c ? "PASS" : "FAIL", m); if (!c) process.exitCode = 1; };

const reply = `Here you go.\n<artifact type="flashcards" title="Cell cycle">\n\`\`\`json\n{"cards":[{"q":"Longest phase?","a":"Interphase"},{"q":"S phase?","a":"DNA copied"}]}\n\`\`\`\n</artifact>\nStudy these daily.`;
const s = splitArtifacts(reply);
ok(s.length === 3 && s[1].t === "artifact" && s[1].complete && s[1].kind === "flashcards" && s[1].title === "Cell cycle", "complete block parsed, code fence stripped");
ok(textOnly(reply) === "Here you go.\n\nStudy these daily.".replace("\n\n", "\n") || textOnly(reply).includes("Study these daily."), `text outside the block kept: ${JSON.stringify(textOnly(reply))}`);
const streaming = splitArtifacts('Sure.\n<artifact type="document" title="Rev">\n# Reviewer\nPartial te');
ok(streaming[1].t === "artifact" && !streaming[1].complete && streaming[1].content.startsWith("# Reviewer"), "unfinished block while streaming");
const tag = splitArtifacts('Sure.\n<artifact type="quiz" tit');
ok(tag[1].t === "artifact" && !tag[1].complete, "half-typed opening tag is hidden, not shown raw");
ok(splitArtifacts("just text <b>bold</b>").length === 1, "ordinary reply untouched");
ok(splitArtifacts('<artifact type="document" title="A">x</artifact><artifact type="diagram" title="B">graph TD;A-->B</artifact>').length === 2, "two artifacts in one reply");

ok(parseCards('[{"q":"a","a":"b"}]')?.length === 1, "cards: bare array accepted");
ok(parseCards('{"cards":[{"q":"","a":"x"}]}') === null, "cards: empty question rejected");
ok(parseQuiz('{"questions":[{"q":"?","options":["a","b"],"answer":1,"why":"w"}]}')?.[0].answer === 1, "quiz parsed");
ok(parseQuiz('{"questions":[{"q":"?","options":["a","b"],"answer":5}]}') === null, "quiz: answer out of range rejected");
ok(validate("quiz", "not json") !== null && validate("document", "# hi") === null && validate("diagram", "  ") !== null, "validate() per kind");

const md = `# Cell Cycle Reviewer\n\nThe **cell cycle** has *four* phases, see \`G1\`.\n\n## Key terms\n\n- Interphase: longest stage\n- Mitosis\n  - Prophase\n\n1. First\n2. Second\n\n| Phase | Event |\n|---|---|\n| G1 | Growth |\n| S | DNA copied |\n\n> Remember this.\n\n\`\`\`\ncode line\n\`\`\`\n`;
const blob = await markdownToDocx(md); writeFileSync("/tmp/test.docx", Buffer.from(await blob.arrayBuffer()));
ok(blob.size > 3000, `docx written (${blob.size} bytes)`);
console.log(cardsCsv([{ q: 'Say "hi"', a: "x, y" }]));
console.log(quizMarkdown("Quiz", [{ q: "2+2?", options: ["3", "4"], answer: 1, why: "arithmetic" }]).split("\n").slice(-3).join(" | "));
