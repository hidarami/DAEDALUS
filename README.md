# DAEDALUS (sidebar, dialogs and grouped Settings)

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
- **Models & API keys** holds the default model and thinking level, the DeepSeek/Grok keys and the Tavily search key.

## Dialogs
Every modal (chat options, folder naming, rename, delete) is a solid white panel over a blurred backdrop with monochrome controls. Press and hold a chat for its options; press and hold a folder to rename or delete it. Escape or the backdrop closes the top dialog only.

## Notes
- Visuals (charts, diagrams, step-by-steps, flashcards, quizzes, calculators) render inside replies. Only files (documents, spreadsheets, presentations, web apps, code) become artifacts, or a visual you choose to open as one.
- Caching: each chat freezes its instructions when it starts and only appends, so DeepSeek and Grok can cache the start of every request (Grok also gets a conversation id). Identical requests reuse a saved answer; searches and photo transcriptions are reused too. Settings > Storage & caching shows what it saved.
- Web search uses Tavily with your own key. Memory and chat history stay on the device.
- OCR runs on the device (Tesseract.js, English). `npm run build` copies its engine and language data into `public/ocr` first; that folder is generated, not committed.
- `scripts/*-test.ts` check the provider adapters, artifact parsing, formula engine, Excel and PowerPoint export offline (`npx tsx scripts/<file>`). The Excel and PowerPoint tests write files you can open to inspect.
- The workflow file is the version that is known to build; keep it when updating.
