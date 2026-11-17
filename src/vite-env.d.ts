/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Shared Tavily search key, injected at build time from a GitHub secret. Empty when not configured. */
  readonly VITE_TAVILY_KEY?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
