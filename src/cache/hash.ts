const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
/** SHA-256 of any JSON-able value. Falls back to a simple hash where WebCrypto is unavailable. */
export async function hashOf(v: unknown): Promise<string> {
  const data = new TextEncoder().encode(typeof v === "string" ? v : JSON.stringify(v));
  if (globalThis.crypto?.subtle) return hex(await crypto.subtle.digest("SHA-256", data));
  let h = 0x811c9dc5; for (const b of data) { h ^= b; h = Math.imul(h, 0x01000193); } return `f${(h >>> 0).toString(16)}${data.length}`;
}
export async function blobHash(b: Blob): Promise<string> {
  const buf = await b.arrayBuffer();
  return globalThis.crypto?.subtle ? hex(await crypto.subtle.digest("SHA-256", buf)) : hashOf(`${b.size}:${new Uint8Array(buf.slice(0, 4096)).join(",")}`);
}
