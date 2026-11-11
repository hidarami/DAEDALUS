import Dexie, { type Table } from "dexie";
import type { Msg } from "../providers/chat";

/** Local database. Later stages add tables (documents, pages, artifacts) as new Dexie versions. */
export interface Chat { id: string; title: string; folderId?: string; createdAt: number; updatedAt: number; modelId: string }
export interface Folder { id: string; name: string; createdAt: number }
export type StoredMsg = Msg & { chatId: string; seq: number };

class WorkspaceDB extends Dexie {
  chats!: Table<Chat, string>; messages!: Table<StoredMsg, string>; folders!: Table<Folder, string>;
  constructor() {
    super("workspace");
    this.version(1).stores({ chats: "id, folderId, updatedAt", messages: "id, chatId", folders: "id, createdAt" });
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
