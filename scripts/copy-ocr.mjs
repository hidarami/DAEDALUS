// Copies the OCR engine, its WASM cores and English language data into public/ocr so the app works offline.
import { cpSync, mkdirSync, readdirSync, existsSync } from "node:fs";
const out = "public/ocr"; mkdirSync(`${out}/core`, { recursive: true }); mkdirSync(`${out}/lang`, { recursive: true });
cpSync("node_modules/tesseract.js/dist/worker.min.js", `${out}/worker.min.js`);
for (const f of readdirSync("node_modules/tesseract.js-core")) if (/-lstm\.wasm\.js$/.test(f)) cpSync(`node_modules/tesseract.js-core/${f}`, `${out}/core/${f}`);
cpSync("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", `${out}/pdf.worker.min.mjs`);
const lang = "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz";
if (!existsSync(lang)) throw new Error("English language data missing");
cpSync(lang, `${out}/lang/eng.traineddata.gz`);
console.log("OCR assets ready:", readdirSync(`${out}/core`).length, "cores");
