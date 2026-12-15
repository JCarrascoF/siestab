import browser from "webextension-polyfill";
import { getSettings, updateSettings } from "../core/config";
import { debugDecide } from "../core/tab-suspender";
import { domainFromUrl, formatWhitelistEntry, isWhitelisted } from "../core/whitelist";
import type { Settings, TabInfo } from "../core/types";

let settings: Settings;

function createTrashIcon(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const paths = [
    "M3 6h18",
    "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6",
    "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2",
  ];
  for (const d of paths) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

function setStatus(text: string): void {
  const status = document.getElementById("status") as HTMLSpanElement;
  status.textContent = text;
}

function renderTimeout(): void {
  const display = document.getElementById("timeout-display") as HTMLSpanElement;
  display.textContent = `${settings.timeoutMinutes} min`;
}

async function renderTabSummaryAndDebug(): Promise<void> {
  const totalEl = document.getElementById("stat-total") as HTMLSpanElement;
  const suspendedEl = document.getElementById("stat-suspended") as HTMLSpanElement;
  const readyEl = document.getElementById("stat-ready") as HTMLSpanElement;
  const debugPanel = document.getElementById("debug-panel") as HTMLElement;
  const debugList = document.getElementById("debug-list") as HTMLUListElement;

  const tabs = await browser.tabs.query({ currentWindow: true });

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

  const decisions = debugDecide(tabInfos, settings);
  const discardedCount = tabInfos.filter((t) => t.discarded).length;
  const readyCount = decisions.filter((d) => d.wouldSuspend).length;

  totalEl.textContent = String(tabInfos.length);
  suspendedEl.textContent = String(discardedCount);
  readyEl.textContent = String(readyCount);

  debugList.innerHTML = "";
  if (!settings.debug) {
    debugPanel.classList.add("hidden");
    return;
  }

  const now = Date.now();
  debugPanel.classList.remove("hidden");
  for (const d of decisions) {
    const li = document.createElement("li");
    li.className = "debug-row";

    const isDiscarded = d.reason === "already discarded";
    const isTabWhitelisted = d.whitelistMatches.length > 0;
    const idleMin = Math.max(0, Math.round((now - d.lastAccessed) / 60000));

    let dotClass = "dot-keep";
    let label = `${idleMin}m`;
    let tooltip = d.reason;

    if (d.active) {
      label = "current";
      tooltip = "Current tab in this window";
    } else if (d.pinned) {
      label = "pinned";
    } else if (d.audible) {
      label = "audio";
    } else if (isDiscarded && isTabWhitelisted) {
      dotClass = "dot-suspended";
      label = "whitelisted · suspended";
      tooltip = "Whitelisted, currently suspended until visited";
    } else if (isDiscarded) {
      dotClass = "dot-suspended";
      label = "suspended";
      tooltip = "Already suspended (RAM freed)";
    } else if (isTabWhitelisted) {
      label = "whitelisted";
    } else if (d.wouldSuspend) {
      dotClass = "dot-ready";
      label = `ready (${idleMin}m)`;
    }

    const dot = document.createElement("span");
    dot.className = `status-dot ${dotClass}`;

    const host = document.createElement("span");
    host.className = "debug-host";
    host.textContent = domainFromUrl(d.url) || d.title || d.url;
    host.title = d.url;

    const reason = document.createElement("span");
    reason.className = d.active ? "debug-reason debug-reason-current" : "debug-reason";
    reason.textContent = label;
    reason.title = tooltip;

    li.appendChild(dot);
    li.appendChild(host);
    li.appendChild(reason);
    debugList.appendChild(li);
  }
}

function setupTimeoutEdit(): void {
  const editBtn = document.getElementById("timeout-edit") as HTMLButtonElement;
  const editRow = document.getElementById("timeout-edit-row") as HTMLDivElement;
  const input = document.getElementById("timeout-input") as HTMLInputElement;
  const saveBtn = document.getElementById("timeout-save") as HTMLButtonElement;
  const cancelBtn = document.getElementById("timeout-cancel") as HTMLButtonElement;

  function exitTimeoutEdit(): void {
    editRow.classList.add("hidden");
    editBtn.classList.remove("hidden");
  }

  editBtn.onclick = () => {
    editRow.classList.remove("hidden");
    editBtn.classList.add("hidden");
    input.value = String(settings.timeoutMinutes);
    input.focus();
  };

  saveBtn.onclick = async () => {
    const val = parseInt(input.value, 10);
    if (!isNaN(val) && val >= 1 && val <= 1440) {
      settings = await updateSettings({ timeoutMinutes: val });
      await renderTabSummaryAndDebug();
    }
    renderTimeout();
    exitTimeoutEdit();
  };

  cancelBtn.onclick = exitTimeoutEdit;

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") saveBtn.click();
    if (e.key === "Escape") cancelBtn.click();
  });
}

function renderWhitelist(): void {
  const list = document.getElementById("whitelist-list")!;
  const emptyHint = document.getElementById("whitelist-empty")!;
  list.innerHTML = "";

  if (settings.whitelist.length === 0) {
    emptyHint.classList.remove("hidden");
    return;
  }
  emptyHint.classList.add("hidden");

  for (const entry of settings.whitelist) {
    const li = document.createElement("li");
    li.className = "whitelist-item";

    const domainSpan = document.createElement("span");
    domainSpan.textContent = formatWhitelistEntry(entry);
    domainSpan.className = "whitelist-domain";

    const trashBtn = document.createElement("button");
    trashBtn.className = "icon-btn icon-btn-danger";
    trashBtn.title = "Remove";
    trashBtn.setAttribute("aria-label", `Remove ${entry.domain}`);
    trashBtn.appendChild(createTrashIcon());
    trashBtn.onclick = async () => {
      settings = await updateSettings({
        whitelist: settings.whitelist.filter((w) => w.domain !== entry.domain),
      });
      renderWhitelist();
      await refreshWhitelistCurrentButton();
      await renderTabSummaryAndDebug();
    };

    li.appendChild(domainSpan);
    li.appendChild(trashBtn);
    list.appendChild(li);
  }
}

function setupWhitelistEdit(): void {
  const editBtn = document.getElementById("whitelist-edit") as HTMLButtonElement;
  const form = document.getElementById("add-whitelist-form") as HTMLFormElement;
  const input = document.getElementById("whitelist-input") as HTMLInputElement;
  const cancelBtn = document.getElementById("whitelist-cancel") as HTMLButtonElement;

  function exitWhitelistEdit(): void {
    form.classList.add("hidden");
    editBtn.classList.remove("hidden");
    input.value = "";
  }

  editBtn.onclick = () => {
    form.classList.remove("hidden");
    editBtn.classList.add("hidden");
    input.focus();
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const domain = input.value.trim();
    if (domain && !settings.whitelist.some((w) => w.domain === domain)) {
      settings = await updateSettings({ whitelist: [...settings.whitelist, { domain }] });
      renderWhitelist();
      await refreshWhitelistCurrentButton();
      await renderTabSummaryAndDebug();
    }
    exitWhitelistEdit();
  };

  cancelBtn.onclick = exitWhitelistEdit;

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") cancelBtn.click();
  });
}

async function getActiveTabDomain(): Promise<{ url: string; domain: string } | null> {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const url = tabs[0]?.url;
  if (!url) return null;
  const domain = domainFromUrl(url);
  if (!domain) return null;
  return { url, domain };
}

async function refreshWhitelistCurrentButton(): Promise<void> {
  const btn = document.getElementById("whitelist-current") as HTMLButtonElement;
  const active = await getActiveTabDomain();
  if (!active) {
    btn.disabled = true;
    btn.textContent = "Whitelist this site";
    return;
  }
  if (isWhitelisted(active.url, settings.whitelist)) {
    btn.disabled = true;
    btn.textContent = `${active.domain} (whitelisted)`;
  } else {
    btn.disabled = false;
    btn.textContent = `Whitelist ${active.domain}`;
  }
}

function setupWhitelistCurrent(): void {
  const btn = document.getElementById("whitelist-current") as HTMLButtonElement;
  btn.onclick = async () => {
    const active = await getActiveTabDomain();
    if (!active) return;
    if (!settings.whitelist.some((w) => w.domain === active.domain)) {
      settings = await updateSettings({
        whitelist: [...settings.whitelist, { domain: active.domain }],
      });
      renderWhitelist();
      await refreshWhitelistCurrentButton();
      await renderTabSummaryAndDebug();
      setStatus(`Whitelisted ${active.domain}`);
    }
  };
}

function setupSuspendAll(): void {
  const suspendBtn = document.getElementById("suspend-all") as HTMLButtonElement;
  suspendBtn.onclick = async () => {
    suspendBtn.disabled = true;
    setStatus("Suspending inactive tabs...");
    try {
      const response = (await browser.runtime.sendMessage({
        type: "suspend-all-inactive",
      })) as { ok?: boolean; suspended?: number } | undefined;
      const count = response?.suspended ?? 0;
      setStatus(
        count === 0
          ? "No inactive tabs to suspend."
          : `Suspended ${count} tab${count === 1 ? "" : "s"}.`
      );
      await renderTabSummaryAndDebug();
    } catch (e) {
      setStatus(`Error: ${String(e)}`);
    } finally {
      setTimeout(() => {
        suspendBtn.disabled = false;
      }, 1000);
    }
  };
}

function setupDebugMode(): void {
  const toggle = document.getElementById("debug-toggle") as HTMLButtonElement;
  toggle.setAttribute("aria-expanded", String(settings.debug));
  toggle.onclick = async () => {
    const enabled = !settings.debug;
    settings = await updateSettings({ debug: enabled });
    toggle.setAttribute("aria-expanded", String(enabled));
    await renderTabSummaryAndDebug();
  };
}

function setupCloseButton(): void {
  (document.getElementById("close") as HTMLButtonElement).onclick = () => {
    window.close();
  };
}

async function init(): Promise<void> {
  settings = await getSettings();
  renderTimeout();
  renderWhitelist();
  setupCloseButton();
  setupTimeoutEdit();
  setupWhitelistEdit();
  setupWhitelistCurrent();
  setupSuspendAll();
  setupDebugMode();
  await Promise.all([refreshWhitelistCurrentButton(), renderTabSummaryAndDebug()]);
}

void init();
