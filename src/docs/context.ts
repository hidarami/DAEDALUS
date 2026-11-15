import { db } from "../data/db";
/** The text of attached documents, read fresh from the device each time a message is sent. Only transcribed pages are included. */
const memo = new Map<string, string>();
export async function docContext(ids: string[]) {
  const stamp = (await Promise.all(ids.map(async id => { const d = await db.docs.get(id); return d ? `${id}:${d.updatedAt}` : `${id}:gone`; }))).join("|");
  const hit = memo.get(stamp); if (hit !== undefined) return hit;
  const parts: string[] = [];
  for (const id of ids) {
    const d = await db.docs.get(id); if (!d) continue;
    const pages = await db.pages.where("docId").equals(id).sortBy("order");
    const body = pages.flatMap((p, i) => (p.status === "done" && p.text ? [`[Page ${i + 1}]\n${p.text}`] : [])).join("\n\n");
    if (body) parts.push(`<document title="${d.title.replace(/"/g, "'")}">\n${body}\n</document>`);
  }
  const out = parts.join("\n\n"); if (memo.size >= 30) memo.delete(memo.keys().next().value!); memo.set(stamp, out); return out;
}
export const tokensOf = (chars: number) => Math.ceil(chars / 4);
