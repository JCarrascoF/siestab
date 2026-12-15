import browser from "webextension-polyfill";
import type { Settings } from "./types";
import { DEFAULT_TIMEOUT_MINUTES } from "../constants";

export async function getSettings(): Promise<Settings> {
  const stored = await browser.storage.local.get("settings");
  return (stored.settings as Settings) ?? loadDefaults();
}

export async function updateSettings(partial: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const next = { ...current, ...partial };
  await browser.storage.local.set({ settings: next });
  return next;
}

export function loadDefaults(): Settings {
  return {
    timeoutMinutes: DEFAULT_TIMEOUT_MINUTES,
    whitelist: [],
    debug: false,
  };
}
