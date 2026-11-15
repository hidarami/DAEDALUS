# Workspace (stage 8: projects, library, photos, continue, caching)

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
- `src/styles/tokens.css`: design tokens (colors, type, space, shape) from the mockup
- `src/providers/registry.ts`: provider and model registry (DeepSeek is the default)
- `src/components`, `src/screens`: UI

## Notes
- Visuals (charts, diagrams, step-by-steps, flashcards, quizzes, calculators) render inside replies. Only files (documents, spreadsheets, presentations, web apps, code) become artifacts, or a visual you choose to open as one.
- Caching: each chat freezes its instructions when it starts and only appends, so DeepSeek and Grok can cache the start of every request (Grok also gets a conversation id). Identical requests reuse a saved answer; searches and photo transcriptions are reused too. Settings > Caching shows what it saved.
- Web search uses Tavily with your own key (Settings). Memory and chat history stay on the device.
- OCR runs on the device (Tesseract.js, English). `npm run build` copies its engine and language data into `public/ocr` first; that folder is generated, not committed.
- `scripts/*-test.ts` check the provider adapters, artifact parsing, formula engine, Excel and PowerPoint export offline (`npx tsx scripts/<file>`). The Excel and PowerPoint tests write files you can open to inspect.
- The workflow file is the version that is known to build; keep it when updating.
