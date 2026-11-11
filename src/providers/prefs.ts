export const getInstructions = () => { try { return localStorage.getItem("ws.instructions") ?? ""; } catch { return ""; } };
export const setInstructions = (v: string) => { try { localStorage.setItem("ws.instructions", v.trim()); } catch { /* ignore */ } };
