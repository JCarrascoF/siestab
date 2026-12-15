import type { Settings, TabInfo } from "./types";
import { isWhitelisted, getWhitelistMatches } from "./whitelist";

export interface DebugTabInfo {
  id: number;
  url: string;
  title: string;
  active: boolean;
  pinned: boolean;
  audible: boolean;
  lastAccessed: number;
  wouldSuspend: boolean;
  reason: string;
  whitelistMatches: string[];
}

export interface DecideOptions {
  /** When true, ignore the inactivity timeout and suspend all eligible tabs immediately. */
  force?: boolean;
}

export function decide(tabs: TabInfo[], settings: Settings, options?: DecideOptions): number[] {
  const now = Date.now();
  const thresholdMs = settings.timeoutMinutes * 60 * 1000;
  const force = options?.force ?? false;
  return tabs.filter((t) => {
    if (t.active || t.pinned || t.audible || t.discarded) return false;
    if (isWhitelisted(t.url, settings.whitelist)) return false;
    if (force) return true;
    return now - t.lastAccessed > thresholdMs;
  }).map((t) => t.id);
}

export function debugDecide(tabs: TabInfo[], settings: Settings, options?: DecideOptions): DebugTabInfo[] {
  const now = Date.now();
  const thresholdMs = settings.timeoutMinutes * 60 * 1000;
  const force = options?.force ?? false;
  return tabs.map((t) => {
    const whitelistMatches = getWhitelistMatches(t.url, settings.whitelist);
    let wouldSuspend = false;
    let reason = "";
    if (t.active) {
      reason = "active tab";
    } else if (t.pinned) {
      reason = "pinned tab";
    } else if (t.audible) {
      reason = "audible tab";
    } else if (t.discarded) {
      reason = "already discarded";
    } else if (isWhitelisted(t.url, settings.whitelist)) {
      reason = `whitelisted: ${whitelistMatches.join(", ")}`;
    } else if (force) {
      wouldSuspend = true;
      reason = "manual suspend";
    } else if (now - t.lastAccessed > thresholdMs) {
      wouldSuspend = true;
      const idleMin = Math.round((now - t.lastAccessed) / 60000);
      reason = `idle ${idleMin} min (> ${settings.timeoutMinutes} min)`;
    } else {
      const idleMin = Math.round((now - t.lastAccessed) / 60000);
      reason = `idle ${idleMin} min (< ${settings.timeoutMinutes} min)`;
    }
    return {
      id: t.id,
      url: t.url,
      title: t.title,
      active: t.active,
      pinned: t.pinned,
      audible: t.audible,
      lastAccessed: t.lastAccessed,
      wouldSuspend,
      reason,
      whitelistMatches,
    };
  });
}
