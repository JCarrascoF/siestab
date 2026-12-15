import browser from "webextension-polyfill";
import { ALARM_NAME, ALARM_INTERVAL_MINUTES } from "./constants";
import { getSettings, updateSettings } from "./core/config";
import { decide, debugDecide } from "./core/tab-suspender";
import { domainFromUrl } from "./core/whitelist";
import type { TabInfo } from "./core/types";

const MENU_WHITELIST_TAB = "siestab-whitelist-tab";
const MENU_SUSPEND_TAB = "siestab-suspend-tab";
const COMMAND_SUSPEND_ALL = "suspend-all-inactive";

interface SuspendResult {
  ok: boolean;
  suspended: number;
  attempted: number;
}

async function hasUnsavedFormInput(tabId: number): Promise<boolean> {
  try {
    const results = await browser.scripting.executeScript({
      target: { tabId },
      func: () => {
        const fields = document.querySelectorAll("textarea, input");
        for (const el of fields) {
          if (el instanceof HTMLTextAreaElement) {
            if (el.value !== el.defaultValue && el.value.trim().length > 0) return true;
          } else if (el instanceof HTMLInputElement) {
            const type = el.type.toLowerCase();
            if (
              type === "hidden" ||
              type === "submit" ||
              type === "button" ||
              type === "reset" ||
              type === "checkbox" ||
              type === "radio" ||
              type === "file"
            ) {
              continue;
            }
            if (el.value !== el.defaultValue && el.value.trim().length > 0) return true;
          }
        }
        return false;
      },
    });
    return results.some((r) => r.result === true);
  } catch {
    // Restricted pages (about:, addons.mozilla.org) or ungranted host permission
    return false;
  }
}

async function updateBadge(): Promise<void> {
  try {
    const tabs = await browser.tabs.query({});
    const discardedCount = tabs.filter((t) => t.discarded).length;
    await browser.action.setBadgeText({
      text: discardedCount > 0 ? String(discardedCount) : "",
    });
    await browser.action.setBadgeBackgroundColor({ color: "#2563eb" });
  } catch (e) {
    console.warn("siestab: failed to update badge", e);
  }
}

async function checkAndSuspend(options?: { force?: boolean }): Promise<SuspendResult> {
  const settings = await getSettings();
  const tabs = await browser.tabs.query({});
  const tabInfos: TabInfo[] = tabs
    .filter((t): t is browser.Tabs.Tab & { id: number } => t.id !== undefined)
    .map((t) => ({
      id: t.id,
      title: t.title ?? "",
      url: t.url ?? "",
      active: t.active ?? false,
      pinned: t.pinned ?? false,
      audible: t.audible ?? false,
      discarded: t.discarded ?? false,
      lastAccessed: t.lastAccessed ?? 0,
    }));

  const toSuspend = decide(tabInfos, settings, options);

  if (settings.debug) {
    const mode = options?.force ? "manual" : `alarm (timeout=${settings.timeoutMinutes}min)`;
    console.log(`[siestab] ${mode}: checking ${tabInfos.length} tabs`);
    for (const d of debugDecide(tabInfos, settings, options)) {
      const icon = d.wouldSuspend ? "🔴 SUSPEND" : "🟢 KEEP";
      console.log(`[siestab] ${icon} [${d.id}] (${d.reason}): ${d.url}`);
    }
  }

  let suspended = 0;
  for (const id of toSuspend) {
    if (!options?.force && (await hasUnsavedFormInput(id))) {
      if (settings.debug) {
        console.log(`[siestab] 🟢 KEEP [${id}] (unsaved form input)`);
      }
      continue;
    }
    try {
      await browser.tabs.discard(id);
      suspended++;
    } catch (e) {
      console.warn("siestab: failed to discard tab", id, e);
    }
  }

  if (suspended > 0) {
    console.log(`siestab: discarded ${suspended} tab(s)`);
  }

  await updateBadge();
  return { ok: true, suspended, attempted: toSuspend.length };
}

async function ensureAlarm(): Promise<void> {
  const existing = await browser.alarms.get(ALARM_NAME);
  if (!existing) {
    await browser.alarms.create(ALARM_NAME, { periodInMinutes: ALARM_INTERVAL_MINUTES });
  }
}

async function ensureContextMenus(): Promise<void> {
  try {
    await browser.contextMenus.removeAll();
    browser.contextMenus.create({
      id: MENU_WHITELIST_TAB,
      title: "Toggle site in siestab whitelist",
      contexts: ["tab"],
    });
    browser.contextMenus.create({
      id: MENU_SUSPEND_TAB,
      title: "Suspend this tab",
      contexts: ["tab"],
    });
  } catch (e) {
    console.warn("siestab: failed to create context menus", e);
  }
}

browser.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === MENU_WHITELIST_TAB && tab?.url) {
    const domain = domainFromUrl(tab.url);
    if (!domain) return;
    const settings = await getSettings();
    const exists = settings.whitelist.some((w) => w.domain.toLowerCase() === domain);
    const nextWhitelist = exists
      ? settings.whitelist.filter((w) => w.domain.toLowerCase() !== domain)
      : [...settings.whitelist, { domain }];
    await updateSettings({ whitelist: nextWhitelist });
    console.log(`siestab: ${exists ? "removed" : "added"} ${domain} in whitelist`);
    if (!exists && tab.discarded && tab.id !== undefined) {
      try {
        await browser.tabs.reload(tab.id);
        await updateBadge();
      } catch (e) {
        console.warn("siestab: failed to reload whitelisted tab", tab.id, e);
      }
    }
    return;
  }

  if (info.menuItemId === MENU_SUSPEND_TAB && tab?.id !== undefined) {
    if (tab.active || tab.discarded) return;
    try {
      await browser.tabs.discard(tab.id);
      await updateBadge();
    } catch (e) {
      console.warn("siestab: failed to discard tab from context menu", tab.id, e);
    }
  }
});

browser.commands.onCommand.addListener((command) => {
  if (command === COMMAND_SUSPEND_ALL) {
    void checkAndSuspend({ force: true });
  }
});

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    void checkAndSuspend();
  }
});

browser.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  if (changeInfo.discarded !== undefined) {
    void updateBadge();
  }
});

browser.tabs.onRemoved.addListener(() => {
  void updateBadge();
});

browser.runtime.onInstalled.addListener(() => {
  void ensureAlarm();
  void ensureContextMenus();
  void updateBadge();
  setTimeout(() => {
    void checkAndSuspend();
  }, 5000);
});

browser.runtime.onStartup.addListener(() => {
  void ensureAlarm();
  void updateBadge();
  setTimeout(() => {
    void checkAndSuspend();
  }, 5000);
});

browser.runtime.onMessage.addListener((msg: unknown) => {
  if (typeof msg === "object" && msg !== null && (msg as { type?: string }).type === COMMAND_SUSPEND_ALL) {
    return checkAndSuspend({ force: true });
  }
  return undefined;
});

void ensureAlarm();
void updateBadge();
