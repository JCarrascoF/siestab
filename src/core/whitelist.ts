import type { WhitelistEntry } from "./types";

export function domainFromUrl(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname.toLowerCase();
  } catch {
    return "";
  }
}

function extractProtocolAndHost(entry: WhitelistEntry): { protocol: string | null; host: string } {
  const raw = entry.domain.trim();
  if (raw.startsWith("https://")) {
    return { protocol: "https:", host: raw.slice(8).split("/")[0].toLowerCase() };
  }
  if (raw.startsWith("http://")) {
    return { protocol: "http:", host: raw.slice(7).split("/")[0].toLowerCase() };
  }
  return { protocol: null, host: raw.split("/")[0].toLowerCase() };
}

function hostMatches(domain: string, host: string): boolean {
  return domain === host || domain.endsWith(`.${host}`);
}

export function isWhitelisted(url: string, whitelist: WhitelistEntry[]): boolean {
  return getWhitelistMatches(url, whitelist).length > 0;
}

export function getWhitelistMatches(url: string, whitelist: WhitelistEntry[]): string[] {
  const domain = domainFromUrl(url);
  if (!domain) return [];

  let urlProtocol: string;
  try {
    urlProtocol = new URL(url).protocol;
  } catch {
    return [];
  }

  const matches: string[] = [];
  for (const w of whitelist) {
    const { protocol, host } = extractProtocolAndHost(w);
    if (!host || !hostMatches(domain, host)) continue;
    // No protocol specified → matches both http and https
    if (protocol === null) {
      matches.push(host);
      continue;
    }
    // Protocol specified → must match exactly
    if (protocol === urlProtocol) {
      matches.push(`${protocol}//${host}`);
    }
  }
  return matches;
}

export function formatWhitelistEntry(entry: WhitelistEntry): string {
  const domain = entry.domain.trim();
  if (domain.startsWith("https://")) return domain;
  if (domain.startsWith("http://")) return domain;
  return `(http/https)://${domain}`;
}
