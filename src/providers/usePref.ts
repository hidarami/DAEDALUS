import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

/** Read a setting without subscribing. Settings live in local storage on the device. */
export const readPref = (key: string, fallback = ""): string => {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
};

/** Tell every screen that has a setting on screen to read it again. */
export const notifyPrefs = () => listeners.forEach(f => f());

/** Write a setting and update everything that shows it. */
export const writePref = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
  notifyPrefs();
};

export const subscribePrefs = (cb: () => void) => {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
};

/** A setting stored on the device that every screen reads live, so changing it in one place updates the rest at once. */
export function usePref(key: string, fallback: string): [string, (v: string) => void] {
  const v = useSyncExternalStore(subscribePrefs, () => readPref(key, fallback));
  return [v, (n: string) => writePref(key, n)];
}
