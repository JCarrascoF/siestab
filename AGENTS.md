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

## Branching & Commit Convention
- `main` only moves via PR merge; never push directly to `main`.
- Branch naming:
  - `feat/<scope>` — new feature
  - `fix/<scope>` — bug fix
  - `docs/<scope>` — documentation only
  - `chore/<scope>` — infrastructure (CI, pipeline, tooling, UI cleanup)
  - `chore/release-vX.Y.Z` — dedicated release branch from `main` (version bump only)
- Atomic commits: `<type>(<scope>): <desc>` (imperative, lowercase, no trailing period), with `<type>` in `feat`, `fix`, `docs`, `test`, `refactor`, `chore`.
- Branch names, commit messages, and PR titles/descriptions are written in English.

## Versioning & Release Workflow (AMO)
Mozilla Add-ons (AMO) **rejects duplicate version numbers**, so every new build submitted for signing must bump the version. Feature/fix/chore branches (`feat/*`, `fix/*`, `docs/*`, `chore/*`) **must not** bump versions. Releases are automated via GitHub Actions on merge to `main`:

1. **Create a release branch** from `main`: `chore/release-vX.Y.Z`.
2. **Bump version** (SemVer `MAJOR.MINOR.PATCH`) in **both**:
   - `manifest.json` (`"version"`)
   - `package.json` (`"version"`)
3. **Verify locally**:
   ```bash
   npx tsc --noEmit && npm run build
   ```
4. **Commit & open a PR to `main`**:
   - Commit with `chore(version): bump to vX.Y.Z` (do **not** create the git tag on the branch).
   - `.github/workflows/ci.yml` runs `tsc --noEmit`, `npm run build`, and verifies `package.json` and `manifest.json` versions match.
5. **Merge into `main`**:
   - `.github/workflows/main.yml` runs quality checks, automatically creates and pushes tag `vX.Y.Z` if it does not exist yet, and triggers `.github/workflows/release.yml`.
   - `.github/workflows/release.yml` builds the extension, packages `siestab.zip` and `siestab-source.zip`, and creates the GitHub Release with both archives attached.
6. **Submit to AMO** (automated):
   - The `submit-amo` job in `.github/workflows/release.yml` downloads `siestab.zip` from the GitHub Release and submits it via `web-ext sign --channel=listed`, using the `AMO_JWT_ISSUER` / `AMO_JWT_SECRET` repository secrets. The submitted version goes to Mozilla review.
   - Manual fallback: download `siestab.zip` and `siestab-source.zip` from the GitHub Release and upload them to Mozilla Add-ons.
   - Recovery: if `submit-amo` fails, re-run `release.yml` via `workflow_dispatch` with the `tag` input (e.g. `v1.0.1`). Release creation is idempotent (an existing GitHub Release is reused), so only the AMO submission is retried. Note: GitHub's "Re-run failed jobs" re-executes the workflow from the original commit and cannot pick up fixes, so dispatch is the supported retry path.

Manual packaging fallback (do not commit `.zip` files to git):
```bash
rm -f siestab.zip && (cd build && zip -r ../siestab.zip . -x "*.DS_Store")
rm -f siestab-source.zip && zip -r siestab-source.zip README.md README.en.md LICENSE manifest.json package.json package-lock.json tsconfig.json esbuild.config.mjs icons src -x "*.DS_Store"
```

## Key Guidelines
- Import `browser` from `webextension-polyfill` (never raw globals)
- Core logic in `src/core/` should be pure functions (no browser API calls)
- Settings are read/written via `src/core/config.ts` (wraps `browser.storage.local`)
- TypeScript strict mode is on — handle null/optional fields explicitly
- Keep `manifest.json` `browser_specific_settings.gecko.data_collection_permissions` (`["none"]`) and `strict_min_version` aligned with AMO requirements
