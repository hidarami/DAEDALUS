import { subscribePrefs } from "../providers/usePref";
import { getChoice, getPref, type ColorMode } from "./prefs";

const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");

/** What "system" currently means. */
export const resolvedTheme = (): "light" | "dark" => {
  const mode = getChoice<ColorMode>("colorMode", ["light", "dark", "system"]);
  if (mode === "system") return darkQuery().matches ? "dark" : "light";
  return mode;
};

/** Put the chosen colour mode, text size and answer typeface on the page. */
export function applyAppearance() {
  const root = document.documentElement, theme = resolvedTheme();
  root.dataset.theme = theme;
  root.dataset.scale = getChoice("fontScale", ["sm", "md", "lg"] as const);
  root.dataset.answerFont = getChoice("answerFont", ["serif", "sans"] as const);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#171614" : "#F0EEE6");
}

/** Keep the page in step with the settings and with the phone's own light/dark switch. */
export function watchAppearance() {
  applyAppearance();
  subscribePrefs(applyAppearance);
  const mq = darkQuery();
  const onChange = () => { if (getPref("colorMode") === "system") applyAppearance(); };
  if (mq.addEventListener) mq.addEventListener("change", onChange);
  else mq.addListener(onChange);
}
