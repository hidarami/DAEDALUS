import { completeText } from "../providers/chat";
import { estimateCost, type ModelDef, type Thinking } from "../providers/registry";
import { addUsage } from "../providers/usage";
import { EDIT_SYSTEM, FORMATS } from "./prompt";
import { unfence, validate, type Kind } from "./types";

/** Ask the model to change an artifact. Returns usable new content or throws with a reason. */
export async function reviseArtifact(o: { model: ModelDef; thinking: Thinking; key: string; kind: Kind; content: string; instruction: string; signal?: AbortSignal }) {
  const r = await completeText({ model: o.model, thinking: o.thinking, key: o.key, signal: o.signal,
    system: `${EDIT_SYSTEM}\n\nFormat for this ${o.kind}: ${FORMATS[o.kind]}`,
    prompt: `<current>\n${o.content}\n</current>\n\nRequested change: ${o.instruction}` });
  addUsage({ inTok: r.inTok, outTok: r.outTok, cost: estimateCost(o.model, r.inTok, r.outTok) }, o.model.id);
  let text = unfence(r.text);
  const wrapped = /<artifact[^>]*>([\s\S]*?)<\/artifact>/.exec(text); if (wrapped) text = unfence(wrapped[1]);
  const bad = validate(o.kind, text);
  if (bad) throw new Error(`The AI's answer wasn't usable, so nothing changed. ${bad}`);
  return text;
}
