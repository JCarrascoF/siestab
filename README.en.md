<p align="center">
  <img src="icons/logo.svg" alt="siestab logo" width="88" height="88" />
</p>

<h1 align="center">siestab</h1>

<p align="center">
  <strong>Proactive memory-release agent for Firefox (Manifest V3)</strong>
</p>

<p align="center">
  <a href="https://addons.mozilla.org/firefox/addon/siestab/"><img src="https://img.shields.io/badge/Firefox-Add--on-FF7139?logo=firefox&logoColor=white" alt="Firefox Add-on" /></a>
  <a href="https://github.com/JCarrascoF/siestab/actions/workflows/ci.yml"><img src="https://github.com/JCarrascoF/siestab/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-blue.svg" alt="License: Apache 2.0" /></a>
</p>

<p align="center">
  <a href="README.md">Español</a> · <strong>English</strong>
</p>

---

**siestab** automatically suspends inactive tabs after a configurable timeout (default **5 minutes**) using Firefox's native `browser.tabs.discard()` API, preserving each tab's title, favicon, and session history.

Unlike Firefox's built-in discard —which only triggers under OS memory pressure—, **siestab** proactively keeps your browser's RAM footprint low at all times.

## Screenshots

<p align="center">
  <img src="screenshots/popup-dark.png" alt="Main popup with stats, timeout and whitelist" width="280" />
  <img src="screenshots/popup-inspector-dark.png" alt="Live Inspector panel" width="280" />
</p>

## Features

- **Configurable auto-suspension**: checks inactive tabs every minute and discards those idle longer than your configured timeout (`5 min` default, `1–1440` min).
- **Smart protection**:
  - Never suspends **active**, **pinned**, or **audible** tabs.
  - **Automatic Form Guard**: checks on demand right before suspending whether a tab has unsaved text in `<textarea>` or `<input>` fields and keeps it alive (no persistent content scripts injected into pages).
  - **Domain whitelist** (supports subdomains and optional protocol matching): adding `youtube.com` also protects `www.youtube.com` and `music.youtube.com`.
- **Tab context menu (right-click)**:
  - *Toggle site in siestab whitelist* (automatically reloads a suspended tab when whitelisted).
  - *Suspend this tab*.
- **Clean popup & live Inspector**: current-window stats (*Open / Suspended / Ready*), inline timeout & whitelist editing, quick actions (*Suspend all inactive now* / `Alt+Shift+S`), and an expandable **Inspector** panel.
- **100% local & private**: zero telemetry, zero accounts, zero network requests (`data_collection_permissions: ["none"]`).

## Installation

Install **siestab** directly from [Mozilla Add-ons](https://addons.mozilla.org/firefox/addon/siestab/).

## Build Requirements

- **Operating System**: macOS, Linux, or Windows
- **Node.js**: v20+ (built and verified with Node.js v24.18.0 and npm 11+)
- **npm**: bundled with Node.js

Install Node.js from https://nodejs.org/ if not already installed.

## Build Instructions

1. Install dependencies:
   ```bash
   npm ci
   ```

2. Run the build script:
   ```bash
   npm run build
   ```
   This executes `tsc && node esbuild.config.mjs && mkdir -p build/icons && cp src/popup/popup.html src/popup/popup.css build/src/popup/ && cp icons/logo.svg build/icons/`.

3. The compiled extension is output to `build/` (`build/manifest.json` at the root).

### Load in Firefox (`about:debugging`)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select `build/manifest.json`.

## License

Licensed under the [Apache License 2.0](LICENSE).
