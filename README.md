# Workspace (stage 2: DeepSeek chat)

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
