import { db, uid, type Project } from "../data/db";
import { docContext, tokensOf } from "../docs/context";

export async function createProject(name: string): Promise<Project> {
  const now = Date.now(), p: Project = { id: uid(), name: name.trim() || "Untitled project", instructions: "", docIds: [], createdAt: now, updatedAt: now };
  await db.projects.add(p); return p;
}
export const updateProject = (id: string, patch: Partial<Pick<Project, "name" | "instructions" | "docIds">>) => db.projects.update(id, { ...patch, updatedAt: Date.now() });
export async function deleteProject(id: string) {
  await db.transaction("rw", db.projects, db.chats, async () => { await db.chats.where("projectId").equals(id).modify(c => { delete c.projectId; }); await db.projects.delete(id); });
}
export async function toggleProjectDoc(projectId: string, docId: string) {
  const p = await db.projects.get(projectId); if (!p) return;
  await updateProject(projectId, { docIds: p.docIds.includes(docId) ? p.docIds.filter(d => d !== docId) : [...p.docIds, docId] });
}
/** The project's instructions and knowledge, as one block for the start of the system prompt. */
export async function projectContext(id: string): Promise<string> {
  const p = await db.projects.get(id); if (!p) return "";
  const docs = await docContext(p.docIds);
  return [`Project: ${p.name}`, p.instructions.trim() && `Project instructions:\n${p.instructions.trim()}`, docs && `Project knowledge (documents saved in this project):\n${docs}`].filter(Boolean).join("\n\n");
}
export async function projectTokens(id: string) { const p = await db.projects.get(id); return p ? tokensOf((await docContext(p.docIds)).length) : 0; }
