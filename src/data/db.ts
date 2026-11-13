import Dexie, { type Table } from "dexie";
import type { Msg } from "../providers/chat";

/** Local database. Later stages add tables (documents, pages, artifacts) as new Dexie versions. */
export interface Chat { id: string; title: string; folderId?: string; createdAt: number; updatedAt: number; modelId: string }
export interface Folder { id: string; name: string; createdAt: number }
export interface Doc { id: string; title: string; createdAt: number; updatedAt: number }
export type PageStatus = "waiting" | "processing" | "done" | "failed";
export interface Page {
  id: string; docId: string; order: number; status: PageStatus; progress: number; error?: string;
  text?: string; conf?: number;       // OCR output and its average confidence (0-100)
  via?: "pdf" | "ocr";                // where the text came from: a PDF's own text layer, or recognised from an image
  blob: Blob; w: number; h: number; bookmarked?: boolean;
}
export type StoredMsg = Msg & { chatId: string; seq: number };

class WorkspaceDB extends Dexie {
  chats!: Table<Chat, string>; messages!: Table<StoredMsg, string>; folders!: Table<Folder, string>;
  docs!: Table<Doc, string>; pages!: Table<Page, string>; artifacts!: Table<Artifact, string>; memories!: Table<Memory, string>;
  constructor() {
    super("workspace");
    this.version(1).stores({ chats: "id, folderId, updatedAt", messages: "id, chatId", folders: "id, createdAt" });
    this.version(2).stores({ docs: "id, updatedAt", pages: "id, docId, [docId+order]" });
    this.version(3).stores({ artifacts: "id, kind, updatedAt" });
    this.version(4).stores({ memories: "id, updatedAt" });
  }
}
export const db = new WorkspaceDB();
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export async function persistChat(id: string, msgs: Msg[], modelId: string) {
  const now = Date.now();
  await db.transaction("rw", db.chats, db.messages, async () => {
    if (await db.chats.get(id)) await db.chats.update(id, { updatedAt: now, modelId });
    else await db.chats.add({ id, title: "New chat", createdAt: now, updatedAt: now, modelId });
    await db.messages.where("chatId").equals(id).delete();
    await db.messages.bulkAdd(msgs.map((m, seq) => ({ ...m, chatId: id, seq })));
  });
}
export async function loadChat(id: string): Promise<Msg[]> {
  return (await db.messages.where("chatId").equals(id).sortBy("seq")) as Msg[];
}
export async function deleteChat(id: string) {
  await db.transaction("rw", db.chats, db.messages, async () => { await db.messages.where("chatId").equals(id).delete(); await db.chats.delete(id); });
}

export async function deleteDoc(id: string) {
  await db.transaction("rw", db.docs, db.pages, async () => { await db.pages.where("docId").equals(id).delete(); await db.docs.delete(id); });
}

/* artifacts: AI-made documents, flashcards, quizzes, diagrams and apps, with full version history */
export interface Version { id: string; ts: number; note: string; content: string }
export interface Artifact { id: string; kind: import("../artifacts/types").Kind; title: string; versions: Version[]; partial?: boolean; chatId?: string; createdAt: number; updatedAt: number }

/* memory: short facts about the person, saved by them or at their request */
export interface Memory { id: string; text: string; source: "you" | "ai"; createdAt: number; updatedAt: number }
