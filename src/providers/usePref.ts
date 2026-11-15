import { useSyncExternalStore } from "react";
const listeners = new Set<() => void>();
/** A setting stored on the device that every screen reads live, so changing it in one place updates the rest at once. */
export function usePref(key: string, fallback: string): [string, (v: string) => void] {
  const get = () => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
  const v = useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb); }; }, get);
  return [v, (n: string) => { try { localStorage.setItem(key, n); } catch { /* ignore */ } listeners.forEach(f => f()); }];
}
