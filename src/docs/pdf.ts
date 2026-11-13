// The legacy build runs on older Android WebViews too.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = `${import.meta.env.BASE_URL}ocr/pdf.worker.min.mjs`;
export const MAX_PDF_PAGES = 400;
export interface PdfPage { n: number; total: number; blob: Blob; w: number; h: number; text: string }

type Item = { str?: string; transform?: number[]; height?: number; hasEOL?: boolean };
/** Text items to paragraphs: a larger vertical gap starts a new paragraph. */
export function assembleText(items: Item[]) {
  let out = "", lastY: number | null = null;
  for (const it of items) {
    if (typeof it.str !== "string") continue;
    const y = it.transform?.[5] ?? 0, h = Math.abs(it.transform?.[3] ?? 0) || it.height || 10;
    if (lastY !== null) { const dy = lastY - y; out += dy > h * 1.9 ? "\n\n" : dy > h * 0.4 ? "\n" : ""; }
    out += it.str; if (it.str.trim()) lastY = y;
    if (it.hasEOL && !out.endsWith("\n")) out += "\n";
  }
  return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Reads a PDF page by page: its own text if it has any, plus an image of the page for the photo view and for OCR. */
export async function* readPdf(file: File, maxEdge: number): AsyncGenerator<PdfPage> {
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }), doc = await task.promise;
  try {
    const total = Math.min(doc.numPages, MAX_PDF_PAGES);
    for (let n = 1; n <= total; n++) {
      const page = await doc.getPage(n), base = page.getViewport({ scale: 1 }), scale = Math.min(4, maxEdge / Math.max(base.width, base.height)), vp = page.getViewport({ scale });
      const canvas = document.createElement("canvas"); canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
      await page.render({ canvasContext: canvas.getContext("2d")!, viewport: vp, canvas } as never).promise;
      const blob = await new Promise<Blob>((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error("encode failed"))), "image/jpeg", 0.85));
      const text = assembleText((await page.getTextContent()).items as Item[]);
      page.cleanup(); yield { n, total, blob, w: canvas.width, h: canvas.height, text };
    }
  } finally { void task.destroy(); }
}
export const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
