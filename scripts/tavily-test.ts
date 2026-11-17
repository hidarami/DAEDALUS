import { readFileSync } from "node:fs";
import { tavilySearch, TavilyError } from "../src/search/tavily";
const env = readFileSync(".env.local", "utf8");
const key = /^VITE_TAVILY_KEY=(.+)$/m.exec(env)?.[1]?.trim() ?? "";
if (!key) { console.log("FAIL no key in .env.local"); process.exit(1); }
try {
  const r = await tavilySearch("cell cycle stages", key, undefined, 1);
  console.log("PASS tavily search returned", r.length, "result(s); shared key is working");
} catch (e) {
  console.log("FAIL tavily:", e instanceof TavilyError ? e.kind : "unknown", "-", (e as Error).message);
  process.exit(1);
}
