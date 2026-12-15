export interface Settings {
  timeoutMinutes: number;
  whitelist: WhitelistEntry[];
  debug: boolean;
}

export interface WhitelistEntry {
  domain: string;
}

export interface TabInfo {
  id: number;
  title: string;
  url: string;
  active: boolean;
  pinned: boolean;
  audible: boolean;
  discarded: boolean;
  lastAccessed: number; // epoch ms
}
