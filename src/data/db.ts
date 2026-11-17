import Dexie, { type Table } from "dexie";
import type { Msg } from "../providers/chat";

/** Local database. Later stages add tables (documents, pages, artifacts) as new Dexie versions. */
export interface Chat { id: string; title: string; pinned?: boolean; home?: boolean; folderId?: string; projectId?: string; system?: string; summary?: string; summaryUpTo?: string; createdAt: number; updatedAt: number; modelId: string }
export interface Folder { id: string; name: string; createdAt: number }
export interface Doc { id: string; title: string; createdAt: number; updatedAt: number }
export type PageStatus = "waiting" | "processing" | "done" | "failed";
export interface Page {
  id: string; docId: string; order: number; status: PageStatus; progress: number; error?: string;
  text?: string; conf?: number;       // OCR output and its average confidence (0-100)
  hash?: string; reused?: boolean;    // content hash, so the same photo is never transcribed twice
  via?: "pdf" | "ocr";                // where the text came from: a PDF's own text layer, or recognised from an image
  blob: Blob; w: number; h: number; bookmarked?: boolean;
}
export type StoredMsg = Msg & { chatId: string; seq: number };

class WorkspaceDB extends Dexie {
  chats!: Table<Chat, string>; messages!: Table<StoredMsg, string>; folders!: Table<Folder, string>;
  docs!: Table<Doc, string>; pages!: Table<Page, string>; artifacts!: Table<Artifact, string>; memories!: Table<Memory, string>;
  projects!: Table<Project, string>; images!: Table<StoredImage, string>; respcache!: Table<RespCache, string>; searchcache!: Table<SearchCache, string>;
  constructor() {
    super("workspace");
    this.version(1).stores({ chats: "id, folderId, updatedAt", messages: "id, chatId", folders: "id, createdAt" });
    this.version(2).stores({ docs: "id, updatedAt", pages: "id, docId, [docId+order]" });
    this.version(3).stores({ artifacts: "id, kind, updatedAt" });
    this.version(4).stores({ memories: "id, updatedAt" });
    this.version(5).stores({ chats: "id, folderId, updatedAt, projectId", pages: "id, docId, [docId+order], hash", projects: "id, updatedAt", images: "id", respcache: "key, used", searchcache: "key, ts" });
  }
}
export const db = new WorkspaceDB();
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export async function persistChat(id: string, msgs: Msg[], modelId: string, meta: { projectId?: string; system?: string } = {}) {
  const now = Date.now();
  await db.transaction("rw", db.chats, db.messages, async () => {
    const c = await db.chats.get(id);
    if (c) await db.chats.update(id, { updatedAt: now, modelId, ...(!c.system && meta.system ? { system: meta.system } : {}) });
    else await db.chats.add({ id, title: "New chat", createdAt: now, updatedAt: now, modelId, ...meta });
    await db.messages.where("chatId").equals(id).delete();
    await db.messages.bulkAdd(msgs.map((m, seq) => ({ ...m, chatId: id, seq })));
  });
}
export const getChat = (id: string) => db.chats.get(id);
export async function loadChat(id: string): Promise<Msg[]> {
  return (await db.messages.where("chatId").equals(id).sortBy("seq")) as Msg[];
}
export async function deleteChat(id: string) {
  await db.transaction("rw", db.chats, db.messages, db.images, async () => {
    const ms = await db.messages.where("chatId").equals(id).toArray();
    await db.images.bulkDelete(ms.flatMap(m => m.imgs ?? []));
    await db.messages.where("chatId").equals(id).delete(); await db.chats.delete(id);
  });
}
export async function deleteDoc(id: string) {
  await db.transaction("rw", db.docs, db.pages, db.projects, async () => {
    await db.pages.where("docId").equals(id).delete(); await db.docs.delete(id);
    await db.projects.toCollection().modify(p => { p.docIds = p.docIds.filter(d => d !== id); }); // a deleted document leaves every project
  });
}

/* folders: named groups of chats. Chats stay when their folder goes. */
export async function createFolder(name: string): Promise<Folder> {
  const f: Folder = { id: uid(), name: name.trim(), createdAt: Date.now() };
  await db.folders.add(f);
  return f;
}
export const renameFolder = (id: string, name: string) => db.folders.update(id, { name: name.trim() });
export async function deleteFolder(id: string) {
  await db.transaction("rw", db.folders, db.chats, async () => {
    await db.chats.where("folderId").equals(id).modify({ folderId: undefined });
    await db.folders.delete(id);
  });
}

/* artifacts: AI-made documents, flashcards, quizzes, diagrams and apps, with full version history */
export interface Version { id: string; ts: number; note: string; content: string }
export interface Artifact { id: string; kind: import("../artifacts/types").Kind; title: string; versions: Version[]; partial?: boolean; chatId?: string; createdAt: number; updatedAt: number }

/* memory: short facts about the person, saved by them or at their request */
export interface Memory { id: string; text: string; source: "you" | "ai"; createdAt: number; updatedAt: number }

/* projects: instructions + knowledge documents + chats, kept together */
export interface Project { id: string; name: string; instructions: string; docIds: string[]; createdAt: number; updatedAt: number }
/* photos attached to messages, kept on the device */
export interface StoredImage { id: string; blob: Blob; w: number; h: number; hash: string }
/* caches: saved answers and search results, reused when the request is identical */
export interface RespCache { key: string; text: string; usage: { inTok: number; outTok: number; cost: number }; model: string; created: number; used: number; bytes: number }
export interface SearchCache { key: string; results: { title: string; url: string; content: string }[]; ts: number }
