/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEEPL_API_KEY?: string;
  readonly VITE_OPENAI_API_KEY?: string;
  /** Developer build flag: `free` | `pro` translation endpoint when plan isn’t in storage */
  readonly VITE_DEEPL_PLAN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
