import { useSyncExternalStore } from "react";
import { createWorker, type Worker } from "tesseract.js";
import { db } from "../data/db";
import { bump } from "../cache/stats";

const base = import.meta.env.BASE_URL;
let worker: Promise<Worker> | null = null;
let onProgress: (p: number) => void = () => {};
const getWorker = () => (worker ??= createWorker("eng", 1, {
  workerPath: `${base}ocr/worker.min.js`, corePath: `${base}ocr/core`, langPath: `${base}ocr/lang`,
  gzip: true, cacheMethod: "none",
  logger: m => { if (m.status === "recognizing text") onProgress(m.progress); },
}).catch(e => { worker = null; throw e; }));

const INIT_MS = 45_000, PAGE_MS = 180_000;
const withTimeout = <T,>(p: Promise<T>, ms: number, msg: string) => new Promise<T>((ok, no) => {
  const t = setTimeout(() => no(new Error(msg)), ms);
  p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); });
});
/** Throw the engine away so the next page starts with a fresh one. */
const resetWorker = () => { const w = worker; worker = null; void w?.then(x => x.terminate()).catch(() => {}); };

async function recognize(blob: Blob, progress: (p: number) => void) {
  try {
    const w = await withTimeout(getWorker(), INIT_MS, "The OCR engine didn't start in time. Retry in a moment.");
    onProgress = progress;
    const { data } = await withTimeout(w.recognize(blob), PAGE_MS, "This page took too long to transcribe. Retry it, or use a smaller photo.");
    return { text: data.text.trim(), conf: Math.round(data.confidence) };
  } catch (e) { resetWorker(); throw e; }
}

/* One queue per document. State lives in the database, so an interrupted run resumes where it stopped. */
const running = new Map<string, { stop: boolean }>();
const subs = new Set<() => void>(); const emit = () => subs.forEach(f => f());
export const useRunning = (docId: string) => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, () => running.has(docId));
export const stopDoc = (docId: string) => { const r = running.get(docId); if (r) r.stop = true; };
/** On app start: anything left "processing" by a closed app goes back to waiting. */
export const resetStuck = () => db.pages.filter(p => p.status === "processing").modify({ status: "waiting", progress: 0 });

export async function runDoc(docId: string) {
  if (running.has(docId)) return;
  const ctl = { stop: false }; running.set(docId, ctl); emit();
  try {
    while (!ctl.stop) {
      const next = (await db.pages.where("docId").equals(docId).sortBy("order")).find(p => p.status === "waiting");
      if (!next) break;
      await db.pages.update(next.id, { status: "processing", progress: 0, error: undefined });
      if (next.hash) { // the same photo was transcribed before: reuse it instead of running OCR again
        const twin = await db.pages.where("hash").equals(next.hash).filter(p => p.id !== next.id && p.status === "done" && !!p.text).first();
        if (twin) { await db.pages.update(next.id, { status: "done", progress: 1, text: twin.text, conf: twin.conf, via: twin.via, reused: true }); bump("ocrReused"); continue; }
      }
      let last = 0;
      try {
        const r = await recognize(next.blob, p => { const q = Math.round(p * 20); if (q !== last) { last = q; void db.pages.update(next.id, { progress: p }); } });
        await db.pages.update(next.id, { status: "done", progress: 1, text: r.text, conf: r.conf });
      } catch (e) {
        await db.pages.update(next.id, { status: "failed", error: (e as Error)?.message || "Transcription failed" });
      }
      await db.docs.update(docId, { updatedAt: Date.now() });
    }
  } finally { running.delete(docId); emit(); }
}
