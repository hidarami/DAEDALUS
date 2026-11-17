import { db, type Chat } from "../data/db";
import type { Msg } from "../providers/chat";
import { KIND_LABEL, isKind, splitArtifacts } from "../artifacts/types";
import { saveFile, safeName } from "../artifacts/export";
import { getChoice, getFlag } from "../settings/prefs";
import { toPlainText } from "./text";

export const togglePin = (c: Chat) => db.chats.update(c.id, { pinned: !c.pinned });
export const toggleHome = (c: Chat) => db.chats.update(c.id, { home: !c.home });
export const renameChat = (id: string, title: string) => db.chats.update(id, { title: title.trim() });
export const setChatFolder = (id: string, folderId?: string) => db.chats.update(id, { folderId });
/** Moving a chat to a project rebuilds its instructions, so the saved prompt is cleared. */
export const setChatProject = (id: string, projectId?: string) => db.chats.update(id, { projectId, system: undefined });

/** A chat as readable Markdown: your messages, the replies, and (if wanted) sources. Visuals and files appear as short notes. */
export function transcript(title: string, msgs: Msg[], opts: { sources?: boolean } = {}) {
  const withSources = opts.sources ?? getFlag("shareSources");
  const body = msgs.map(m => {
    if (m.role === "user") return `**You**\n\n${m.text}${m.docs?.length ? `\n\n*Documents: ${m.docs.map(d => d.title).join(", ")}*` : ""}${m.imgs?.length ? `\n\n*${m.imgs.length} photo${m.imgs.length > 1 ? "s" : ""} attached*` : ""}`;
    const text = splitArtifacts(m.text).map(s => s.t === "text" ? s.text : `*[${isKind(s.kind) ? KIND_LABEL[s.kind] : s.t === "visual" ? "Visual" : "File"}: ${s.title}]*`).join("");
    const src = withSources && m.sources?.length ? `\n\n**Sources**\n${m.sources.map(x => `${x.n}. ${x.title} (${x.url})`).join("\n")}` : "";
    return `**Assistant**\n\n${text.trim()}${src}`;
  }).join("\n\n---\n\n");
  return `# ${title}\n\n${body}\n`;
}

/** Share a chat as Markdown (default) or plain text, as chosen in Settings › Sharing. */
export const shareChat = (title: string, msgs: Msg[]) => {
  const plain = getChoice("shareFormat", ["md", "txt"] as const) === "txt";
  const md = transcript(title, msgs);
  return saveFile(`${safeName(title)}.${plain ? "txt" : "md"}`, new Blob([plain ? toPlainText(md) : md], { type: plain ? "text/plain" : "text/markdown" }));
};
