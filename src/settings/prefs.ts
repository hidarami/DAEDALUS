import { useSyncExternalStore } from "react";
import { readPref, subscribePrefs, writePref } from "../providers/usePref";

/** Every setting the app keeps on the device. Values are strings so old and new versions read each other. */
export const PREFS = {
  colorMode: { key: "ws.colorMode", fallback: "light" },
  fontScale: { key: "ws.fontScale", fallback: "md" },
  answerFont: { key: "ws.answerFont", fallback: "serif" },
  profileName: { key: "ws.profile.name", fallback: "" },
  profileFocus: { key: "ws.profile.focus", fallback: "" },
  searchDefault: { key: "ws.searchDefault", fallback: "1" },
  saveChats: { key: "ws.saveChats", fallback: "1" },
  defaultModel: { key: "ws.defaultModel", fallback: "" },
  defaultThinking: { key: "ws.defaultThinking", fallback: "" },
  budget: { key: "ws.budget", fallback: "" },
  notifyAnswer: { key: "ws.notify.answer", fallback: "0" },
  notifyOcr: { key: "ws.notify.ocr", fallback: "0" },
  notifyBudget: { key: "ws.notify.budget", fallback: "1" },
  memoryAuto: { key: "ws.memory.auto", fallback: "1" },
  shareFormat: { key: "ws.share.format", fallback: "md" },
  shareSources: { key: "ws.share.sources", fallback: "1" },
  tavilyExhausted: { key: "ws.tavily.exhausted", fallback: "" },
} as const;

export type PrefName = keyof typeof PREFS;
export type ColorMode = "light" | "dark" | "system";
export type FontScale = "sm" | "md" | "lg";
export type AnswerFont = "serif" | "sans";
export type ShareFormat = "md" | "txt";

export const getPref = (name: PrefName): string => readPref(PREFS[name].key, PREFS[name].fallback);
export const setPref = (name: PrefName, value: string) => writePref(PREFS[name].key, value);
export const getFlag = (name: PrefName) => getPref(name) === "1";
export const setFlag = (name: PrefName, on: boolean) => setPref(name, on ? "1" : "0");
/** One of a fixed set: anything unexpected falls back to the default. */
export const getChoice = <T extends string>(name: PrefName, allowed: readonly T[]): T => {
  const v = getPref(name);
  return (allowed as readonly string[]).includes(v) ? (v as T) : (PREFS[name].fallback as T);
};

/** The setting's live value. Any screen that calls this updates as soon as the setting changes anywhere. */
export function useSetting(name: PrefName): [string, (v: string) => void] {
  const v = useSyncExternalStore(subscribePrefs, () => getPref(name));
  return [v, (n: string) => setPref(name, n)];
}
export function useFlag(name: PrefName): [boolean, (v: boolean) => void] {
  const [v, set] = useSetting(name);
  return [v === "1", (on: boolean) => set(on ? "1" : "0")];
}
export function useChoice<T extends string>(name: PrefName, allowed: readonly T[]): [T, (v: T) => void] {
  const [v, set] = useSetting(name);
  return [(allowed as readonly string[]).includes(v) ? (v as T) : (PREFS[name].fallback as T), set];
}

/** What to call the person. Empty until they add a name in Profile. */
export const displayName = () => getPref("profileName").trim();

/** A short, quiet line about the person for a new chat's system prompt. */
export const profileLine = () => {
  const name = displayName(), focus = getPref("profileFocus").trim();
  return [name ? `The person's name is ${name}.` : "", focus ? `They are studying ${focus}.` : ""].filter(Boolean).join(" ");
};
