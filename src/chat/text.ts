/** Markdown to plain text for "copy without formatting". */
export const toPlainText = (md: string) => md
  .replace(/```[\w-]*\n?/g, "").replace(/^#{1,6}\s+/gm, "").replace(/(\*\*|__)(.*?)\1/g, "$2")
  .replace(/(\*|_)(.*?)\1/g, "$2").replace(/`([^`]+)`/g, "$1").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
  .replace(/^>\s?/gm, "").replace(/^\s*\|?\s*:?-{3,}.*$/gm, "").replace(/\|/g, "  ").trim();
