import { db, uid, type Memory } from "../data/db";

export const memoryOn = () => { try { return localStorage.getItem("ws.memory") !== "0"; } catch { return true; } };
export const setMemoryOn = (v: boolean) => { try { localStorage.setItem("ws.memory", v ? "1" : "0"); } catch { /* ignore */ } };
const norm = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();

export async function addMemory(text: string, source: Memory["source"]): Promise<Memory | null> {
  const t = text.replace(/\s+/g, " ").trim().slice(0, 300); if (!t) return null;
  const dup = (await db.memories.toArray()).find(m => norm(m.text) === norm(t)); if (dup) return dup;
  const now = Date.now(), m: Memory = { id: uid(), text: t, source, createdAt: now, updatedAt: now }; await db.memories.add(m); return m;
}
export const updateMemory = (id: string, text: string) => db.memories.update(id, { text: text.trim().slice(0, 300), updatedAt: Date.now() });
export const deleteMemory = (id: string) => db.memories.delete(id);
export const clearMemories = () => db.memories.clear();

/** What the model is told about the person. Newest first, capped so it stays cheap. */
export async function memoryPrompt() {
  const all = (await db.memories.orderBy("updatedAt").reverse().toArray()).slice(0, 40); let used = 0;
  const lines = all.filter(m => (used += m.text.length) < 2000).map(m => `- ${m.text}`);
  return lines.length ? `What you know about the person (they saved it or asked you to remember it). Use it when relevant. Don't recite it.\n${lines.join("\n")}` : "";
}
