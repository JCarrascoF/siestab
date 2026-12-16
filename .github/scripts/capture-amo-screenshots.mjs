import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const popupHtmlPath = resolve(process.argv[2] || "amo-payload/src/popup/popup.html");
const outDir = resolve(process.argv[3] || "amo-screenshots");
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 420, height: 800 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  await page.addInitScript(() => {
    const now = Date.now();
    const min = 60 * 1000;
    const storageState = {
      settings: {
        timeoutMinutes: 5,
        whitelist: [{ domain: "github.com" }, { domain: "youtube.com" }],
        debug: false,
      },
    };

    const mockTabs = [
      { id: 1, title: "siestab — Mozilla Add-ons", url: "https://addons.mozilla.org/en-US/firefox/", active: true, pinned: false, audible: false, discarded: false, lastAccessed: now },
      { id: 2, title: "Mail — Inbox", url: "https://mail.example.com/inbox", active: false, pinned: true, audible: false, discarded: false, lastAccessed: now - 25 * min },
      { id: 3, title: "Lo-fi Beats", url: "https://www.youtube.com/watch?v=jfKfPfyJRdk", active: false, pinned: false, audible: true, discarded: false, lastAccessed: now - 12 * min },
      { id: 4, title: "JCarrascoF/siestab", url: "https://github.com/JCarrascoF/siestab", active: false, pinned: false, audible: false, discarded: false, lastAccessed: now - 18 * min },
      { id: 5, title: "MDN Web Docs — tabs.discard()", url: "https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/tabs/discard", active: false, pinned: false, audible: false, discarded: false, lastAccessed: now - 9 * min },
      { id: 6, title: "TypeScript Handbook", url: "https://www.typescriptlang.org/docs/", active: false, pinned: false, audible: false, discarded: false, lastAccessed: now - 7 * min },
      { id: 7, title: "Hacker News", url: "https://news.ycombinator.com/", active: false, pinned: false, audible: false, discarded: false, lastAccessed: now - 2 * min },
      { id: 8, title: "Wikipedia — Tab (interface)", url: "https://en.wikipedia.org/wiki/Tab_(interface)", active: false, pinned: false, audible: false, discarded: true, lastAccessed: now - 40 * min },
      { id: 9, title: "esbuild — API", url: "https://esbuild.github.io/api/", active: false, pinned: false, audible: false, discarded: true, lastAccessed: now - 55 * min },
      { id: 10, title: "Firefox Extension Workshop", url: "https://extensionworkshop.com/", active: false, pinned: false, audible: false, discarded: true, lastAccessed: now - 70 * min },
    ];

    globalThis.chrome = { runtime: { id: "siestab-screenshot-mock" } };
    globalThis.browser = {
      runtime: {
        id: "siestab-screenshot-mock",
        sendMessage: async () => ({ ok: true, suspended: 2 }),
      },
      storage: {
        local: {
          get: async (key) => (typeof key === "string" ? { [key]: storageState[key] } : { ...storageState }),
          set: async (obj) => Object.assign(storageState, obj),
        },
      },
      tabs: {
        query: async (queryInfo) => {
          if (queryInfo?.active) return mockTabs.filter((t) => t.active);
          return mockTabs;
        },
      },
    };
  });

  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(`file://${popupHtmlPath}`);
  await page.waitForFunction(() => document.getElementById("stat-total")?.textContent !== "-");

  await page.locator("body").screenshot({ path: resolve(outDir, "popup-light.png"), animations: "disabled" });

  await page.emulateMedia({ colorScheme: "dark" });
  await page.locator("body").screenshot({ path: resolve(outDir, "popup-dark.png"), animations: "disabled" });

  await page.click("#debug-toggle");
  await page.waitForSelector("#debug-panel:not(.hidden)");
  await page.waitForTimeout(250);
  await page.locator("body").screenshot({ path: resolve(outDir, "popup-inspector-dark.png"), animations: "disabled" });

  await page.emulateMedia({ colorScheme: "light" });
  await page.locator("body").screenshot({ path: resolve(outDir, "popup-inspector-light.png"), animations: "disabled" });

  console.log(`✓ Captured AMO screenshots in ${outDir}`);
} finally {
  await browser.close();
}
