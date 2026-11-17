# DAEDALUS (caching, memory, search key and designed exports)

Model-independent AI workspace for study, research and productivity. Capacitor + React + TypeScript.

## Get the APK
1. Create an empty repo on github.com (no README).
2. Upload everything in this folder to it on branch `main`. If the hidden `.github` folder doesn't upload, use **Add file → Create new file**, name it `.github/workflows/build-apk.yml`, and paste in the contents of `build-apk-workflow.txt`.
3. Open the repo's **Actions** tab, pick **Build APK**, and press **Run workflow** (it also runs on every push).
4. When it turns green, open the run and download **workspace-debug-apk**. Unzip it and install `app-debug.apk` on your phone (allow "install unknown apps" when asked).
If the run fails, open the failed step and copy its log to Claude.

## Develop
`npm install` then `npm run dev` for the browser, `npm run sync` to rebuild and copy into `android/`.

## Layout
- `src/styles/tokens.css`: design tokens (colors, type, space, shape, light and dark palettes)
- `src/providers/registry.ts`: provider and model registry (DeepSeek is the default)
- `src/settings`: device settings (preferences, theme application, notifications, data reset)
- `src/screens/settings`: the grouped Settings list and one page per category
- `src/components`, `src/screens`: UI

## Sidebar
The drawer header is the app name on the left and two bare round icons on the right: new chat (+), then search. Search is hidden until the icon is tapped, then it filters titles and message text and clears when closed. Folders are created, renamed and deleted in a modal dialog (press and hold a folder), and the chat list is the only part that scrolls when the keyboard opens.

## Settings
Grouped, one page per category: Profile · Color mode · Font style · Capabilities · Models & API keys · Usage · Storage & caching · Privacy · Permissions · Notifications · Sharing · About.
- **Color mode** is Light, Dark or System (follows the phone live). The palette is warm charcoal in dark mode, set before the first paint so there is no flash.
- **Font style** changes text size for the whole app and the typeface of answers (Newsreader serif or Inter sans).
- **Usage** keeps a daily and per-model breakdown for the current month, plus an optional budget reminder.
- **Privacy** can delete chats, documents or everything, and decides whether new chats are saved by default.
- **Models & API keys** holds the default model and thinking level, the provider keys and the Tavily search key. Provider rows expand one at a time, keys save when you leave the field, and Test/Remove appear only when they apply.

## Dialogs
Every modal (chat options, folder naming, rename, delete) is a solid white panel over a blurred backdrop with monochrome controls. Press and hold a chat for its options; press and hold a folder to rename or delete it. Escape or the backdrop closes the top dialog only.

## Dialogs and editing
Every modal (chat options, folder naming, rename, delete) is a solid white panel over a blurred backdrop with monochrome controls. Press and hold a chat for its options; press and hold a folder to rename or delete it. Escape or the backdrop closes the top dialog only. Chat and folder renames autosave after a pause, so there is no Save/Cancel pair to manage.

## Memory and thinking
- **Memory** learns automatically from saved chats. The model saves durable things as it goes, and a small extra pass after each answer catches anything it missed — subjects, projects, definitions, preferences, decisions. Learned facts appear as undoable chips in the reply and in Settings › Capabilities, where "Learn from conversations" can be turned off. Temporary chats never use or change memory.
- **Thinking** arrives collapsed above the answer ("Thought process"); tap to read it. **Searches** are one collapsed row per reply showing the queries, cached/saved results and source count. Neither is included in shared transcripts.

## Web search key
The build can carry a shared Tavily key injected from the GitHub secret `TAVILY_KEY` (workflow env `VITE_TAVILY_KEY`). Your own key in Settings always takes precedence; the shared key is only a fallback and is never displayed. When shared credits run out, the chat shows a notice pointing to Settings. Locally, put the key in an untracked `.env.local` (see `.env.example`).

> A key compiled into a phone app can be extracted from the APK. This setup keeps it out of the repository and the UI, but a small proxy is the only real protection against abuse.

## Caching
- Each chat freezes its instructions and appends only, so DeepSeek and Grok can cache the start of every request (Grok also gets a conversation id). Saved answers get a small in-memory tier in front of IndexedDB, identical concurrent requests are coalesced, and expired entries are purged at startup.
- Long chats are condensed above about 30k tokens: the oldest span becomes a summary in the system prompt, the recent tail stays verbatim, and pinned messages are never summarized away. The summary is shown collapsed at the top of the chat. A failed summary never blocks the answer.
- Search results and photo transcriptions are reused, and Settings › Storage & caching shows what was saved.

## Exports
DOCX and PPTX are designed rather than dumped: Word has a 12 pt body minimum, Georgia headings, a header with the title, "Page X of Y" footer, styled tables, quotes and code. PowerPoint uses a 20 pt minimum everywhere, with consistent margins, an accent rule, stat cards, two-column and chart layouts. `scripts/export-test.ts` writes samples and `scripts/check-office.py` enforces the typography floors.

## Visualizations
Charts, dashboards, diagrams, step timelines, flashcards, quizzes and calculators render inside replies with the warm editorial palette. Steps are an accordion timeline (no paging buttons), charts support bar, line, area, radar, pie and doughnut, dark mode has its own chart colours, and inline visuals keep only one quiet "Open as artifact" action. Exporting an artifact is where images and files are produced.

## Notes
- Only files (documents, spreadsheets, presentations, web apps, code) become artifacts on their own, or a visual you choose to open as one.
- OCR runs on the device (Tesseract.js, English). `npm run build` copies its engine and language data into `public/ocr` first; that folder is generated, not committed.
- `scripts/*-test.ts` check the provider adapters, artifact parsing, formula engine, caching/compaction, Excel/PowerPoint/Word export and the shared search key offline (`npx tsx scripts/<file>`). The Excel and PowerPoint tests write files you can open to inspect.
- The workflow file is the version that is known to build; keep it when updating.
