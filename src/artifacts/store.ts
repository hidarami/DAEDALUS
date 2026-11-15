import { db, uid, type Artifact } from "../data/db";
import { isKind, splitArtifacts, validate, type Kind } from "./types";

/** Save every artifact in a finished reply. The id is derived from the message, so reopening a chat finds the same artifacts. */
export async function saveArtifacts(msgId: string, text: string, chatId?: string) {
  for (const s of splitArtifacts(text)) {
    if (s.t !== "artifact" || !isKind(s.kind) || !s.content) continue;
    const id = `${msgId}:${s.idx}`;
    const old = await db.artifacts.get(id);
    if (old) { // a reply that was cut off and then continued may now be complete, as long as nobody has edited it
      if (old.partial && old.versions.length === 1 && s.complete && !validate(s.kind as Kind, s.content)) await db.artifacts.update(id, { partial: undefined, versions: [{ ...old.versions[0], content: s.content }], updatedAt: Date.now() });
      continue;
    }
    const now = Date.now();
    await db.artifacts.add({ id, kind: s.kind, title: s.title || "Untitled", chatId, createdAt: now, updatedAt: now,
      partial: !s.complete || validate(s.kind, s.content) !== null || undefined,
      versions: [{ id: uid(), ts: now, note: "Created by AI", content: s.content }] });
  }
}
/** "Open as artifact": turns an inline visual into a saved, editable, exportable artifact. Safe to call twice. */
export async function promoteVisual(id: string, kind: Kind, title: string, content: string) {
  if (await db.artifacts.get(id)) return;
  const now = Date.now(), chatId = (await db.messages.get(id.split(":")[0]))?.chatId;
  await db.artifacts.add({ id, kind, title: title || "Untitled", chatId, createdAt: now, updatedAt: now, versions: [{ id: uid(), ts: now, note: "Opened from a reply", content }] });
}
export const latest = (a: Artifact) => a.versions[a.versions.length - 1];
export async function addVersion(id: string, content: string, note: string) {
  const a = await db.artifacts.get(id); if (!a) return;
  await db.artifacts.update(id, { versions: [...a.versions, { id: uid(), ts: Date.now(), note, content }], updatedAt: Date.now(), partial: undefined });
}
/** A transcript straight from the OCR text: no AI, no cost. */
export async function createTranscript(docId: string) {
  const doc = await db.docs.get(docId); if (!doc) return null;
  const pages = await db.pages.where("docId").equals(docId).sortBy("order");
  const body = pages.flatMap((p, i) => (p.status === "done" && p.text ? [`## Page ${i + 1}\n\n${p.text.replace(/-\n(?=[a-z])/g, "").replace(/([^\n])\n(?!\n)/g, "$1 ")}`] : [])).join("\n\n");
  if (!body) return null;
  const id = uid(), now = Date.now();
  await db.artifacts.add({ id, kind: "document", title: `${doc.title}: transcript`, createdAt: now, updatedAt: now,
    versions: [{ id: uid(), ts: now, note: "Transcribed on this device", content: `# ${doc.title}\n\n${body}` }] });
  return id;
}
