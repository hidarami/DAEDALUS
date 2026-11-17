import { db } from "../data/db";

/** Everything that belongs to a chat: the chat, its messages and the photos attached to them. */
export async function deleteAllChats() {
  await db.transaction("rw", db.chats, db.messages, db.images, async () => {
    await db.messages.clear(); await db.chats.clear(); await db.images.clear();
  });
}

/** Documents, their page photos and their text. Projects keep working, minus the documents. */
export async function deleteAllDocuments() {
  await db.transaction("rw", db.docs, db.pages, db.projects, async () => {
    await db.pages.clear(); await db.docs.clear();
    await db.projects.toCollection().modify(p => { p.docIds = []; });
  });
}

/** Erase every chat, document, file, memory and saved answer, plus every setting and key on the device. */
export async function eraseEverything() {
  const tables = [db.chats, db.messages, db.folders, db.docs, db.pages, db.artifacts, db.memories, db.projects, db.images, db.respcache, db.searchcache];
  for (const t of tables) await t.clear();
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith("ws.")) keys.push(k); }
    keys.forEach(k => localStorage.removeItem(k));
  } catch { /* storage unavailable */ }
}
