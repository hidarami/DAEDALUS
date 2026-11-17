import { getFlag, getPref } from "./prefs";

/** Android's WebView often has no Notification API; every screen checks before offering the switches. */
export const notifySupported = () => typeof window !== "undefined" && typeof Notification !== "undefined";
export type PermState = "granted" | "denied" | "default" | "unsupported";
export const notifyPermission = (): PermState => (notifySupported() ? Notification.permission : "unsupported");

/** Ask the phone once, then report what it said. */
export async function requestNotify(): Promise<PermState> {
  if (!notifySupported()) return "unsupported";
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

/** A device notification when a long job finishes. Quietly does nothing when the phone can't or the person said no. */
export function notify(title: string, body: string, pref: "notifyAnswer" | "notifyOcr") {
  if (!notifySupported() || Notification.permission !== "granted") return;
  if (!getFlag(pref)) return;
  if (typeof document !== "undefined" && document.visibilityState === "visible") return;
  try { new Notification(title, { body }); } catch { /* the WebView refused it */ }
}

/** Whether the monthly budget warning should appear. */
export const budgetAlertsOn = () => getFlag("notifyBudget");
export const budgetAmount = () => Number(getPref("budget")) || 0;
