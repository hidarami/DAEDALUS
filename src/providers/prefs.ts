export const getInstructions = () => { try { return localStorage.getItem("ws.instructions") ?? ""; } catch { return ""; } };
export const setInstructions = (v: string) => { try { localStorage.setItem("ws.instructions", v.trim()); } catch { /* ignore */ } };

export type Visuals = "rich" | "simple";
export const getVisuals = (): Visuals => { try { return localStorage.getItem("ws.visuals") === "simple" ? "simple" : "rich"; } catch { return "rich"; } };
export const setVisuals = (v: Visuals) => { try { localStorage.setItem("ws.visuals", v); } catch { /* ignore */ } };
