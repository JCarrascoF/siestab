# AGENTS.md — siestab

**siestab** is a Firefox WebExtension (Manifest V3) that acts as a **proactive memory-release agent**: it suspends inactive tabs after a configurable timeout (default 5 min) to minimize browser RAM footprint. Unlike Firefox's native discard (which only triggers under system memory pressure), siestab runs on a periodic `browser.alarms` timer.

## Tech Stack
- TypeScript 5.9 (ESNext) → compiled with `tsc` (strict mode)
- Firefox Manifest V3 (`webextension-polyfill` for browser APIs)
- `esbuild` for bundling both `src/background.ts` and `src/popup/popup.ts` (IIFE)
- No UI framework (vanilla HTML/CSS/TS)

## Architecture (High-Level)
`src/background.ts` is the event page, driven by a recurring `browser.alarms` check (1 min interval) that delegates to `src/core/tab-suspender.ts` (pure decision logic). It also manages the tab context menu (`contextMenus`), keyboard shortcut (`Alt+Shift+S`), and extension badge count. `src/popup/` provides user settings (timeout duration, whitelist management), quick actions, and a live tab Inspector via `browser.storage.local`.

See `ARCHITECTURE.md` for full module breakdown and data flow.

## Core Suspension Rules
A tab is suspended only when it is: NOT active, NOT pinned, NOT audible, NOT already `discarded`, NOT whitelisted, AND idle longer than the configured timeout (unless forced manually). See `src/core/tab-suspender.ts` for implementation.

## Build & Install
```bash
npm run build    # tsc + esbuild (background & popup) + copy HTML/CSS → build/
```
Load in Firefox: `about:debugging` → "Load Temporary Add-on" → select `build/manifest.json`.

## Versioning & Release Workflow (AMO)
Mozilla Add-ons (AMO) **rejects duplicate version numbers**, so every new build submitted for signing must bump the version:

1. **Bump version** (SemVer `MAJOR.MINOR.PATCH`) in **both**:
   - `manifest.json` (`"version"`)
   - `package.json` (`"version"`)
2. **Build**:
   ```bash
   npm run build
   ```
3. **Package for AMO** (do not commit `.zip` files to git):
   - Extension package (`manifest.json` at zip root):
     ```bash
     rm -f siestab.zip && (cd build && zip -r ../siestab.zip . -x "*.DS_Store")
     ```
   - Source code package (required by AMO because of `tsc` + `esbuild`):
     ```bash
     rm -f siestab-source.zip && zip -r siestab-source.zip README.md README.en.md LICENSE manifest.json package.json package-lock.json tsconfig.json esbuild.config.mjs icons src -x "*.DS_Store"
     ```
4. **Commit & tag**:
   ```bash
   git add -A && git commit -m "chore(release): vX.Y.Z" && git tag vX.Y.Z
   ```

## Key Guidelines
- Import `browser` from `webextension-polyfill` (never raw globals)
- Core logic in `src/core/` should be pure functions (no browser API calls)
- Settings are read/written via `src/core/config.ts` (wraps `browser.storage.local`)
- TypeScript strict mode is on — handle null/optional fields explicitly
- Keep `manifest.json` `browser_specific_settings.gecko.data_collection_permissions` (`["none"]`) and `strict_min_version` aligned with AMO requirements
