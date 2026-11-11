/** API keys live in app-private storage on this device. Isolated in one file so it can be
 *  swapped for hardware-backed secure storage without touching anything else. */
const k = (p: string) => `ws.key.${p}`;
export const getKey = (p: string) => { try { return localStorage.getItem(k(p)) ?? ""; } catch { return ""; } };
export const setKey = (p: string, v: string) => { try { localStorage.setItem(k(p), v.trim()); } catch { /* storage unavailable */ } };
export const removeKey = (p: string) => { try { localStorage.removeItem(k(p)); } catch { /* ignore */ } };
