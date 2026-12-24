"use strict";

const api = window.browserAPI;
const APP_NAME = "Dream";
const APP_FULL_NAME = "Dream Browser";
const APP_TAGLINE = "Browse like you're dreaming";
let APP_VERSION = "2.2.0"; // replaced with the real installed version at startup
const DREAM_LOGO_SVG = `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="aBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d1650"/><stop offset=".55" stop-color="#5b3fd9"/><stop offset="1" stop-color="#4f8cff"/></linearGradient><linearGradient id="aMoon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfc4ff"/></linearGradient><mask id="aCut"><rect width="512" height="512" fill="#fff"/><circle cx="312" cy="232" r="120" fill="#000"/></mask></defs><rect width="512" height="512" rx="112" fill="url(#aBg)"/><circle cx="236" cy="276" r="142" fill="url(#aMoon)" mask="url(#aCut)"/><path fill="#fff" d="M350 145Q350 175 380 175Q350 175 350 205Q350 175 320 175Q350 175 350 145ZM400 247Q400 262 415 262Q400 262 400 277Q400 262 385 262Q400 262 400 247ZM330 290Q330 310 350 310Q330 310 330 330Q330 310 310 310Q330 310 330 290Z"/></svg>`;
const HOME_URL = "browser://home";
const DEFAULT_SEARCH_URL = "https://duckduckgo.com/?q=%s";
const SEARCH_PRESETS = [
  { name: "DuckDuckGo", url: "https://duckduckgo.com/?q=%s" },
  { name: "Google", url: "https://www.google.com/search?q=%s" },
  { name: "Bing", url: "https://www.bing.com/search?q=%s" },
  { name: "Brave Search", url: "https://search.brave.com/search?q=%s" },
  { name: "Ecosia", url: "https://www.ecosia.org/search?q=%s" },
  { name: "Startpage", url: "https://www.startpage.com/do/search?q=%s" }
];

function isValidSearchTemplate(s) {
  const v = String(s || "").trim();
  return /^https?:\/\/\S+$/i.test(v) && (v.includes("%s") || /[=\/]$/.test(v));
}

function buildSearchUrl(query) {
  const tpl = isValidSearchTemplate(state.searchEngineUrl) ? state.searchEngineUrl.trim() : DEFAULT_SEARCH_URL;
  const enc = encodeURIComponent(query);
  return tpl.includes("%s") ? tpl.split("%s").join(enc) : tpl + enc;
}

const DEFAULT_PROFILE_SETTINGS = {
  homepage: HOME_URL,
  language: "English (United States)",
  defaultBrowser: false,
  themeMode: "Dark",
  savePasswords: true,
  blockTrackers: true,
  searchEngineName: "DuckDuckGo",
  searchEngineUrl: DEFAULT_SEARCH_URL,
  sendDnt: false,
  pageZoom: 100,
  reduceMotion: false,
  highContrast: false,
  focusOutlines: false,
  focusDefaultV: 2,
  energyMode: "off", // off | low (when the battery is low) | on
  blockPasskeys: true,
  startupMode: "fresh" // fresh | restore
};
const PROFILE_SETTING_KEYS = Object.keys(DEFAULT_PROFILE_SETTINGS);

/* Sign-in providers and their logos (shown instead of the normal account icon). */
const ICONS = {
  google: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`,
  microsoft: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="9.5" height="9.5" fill="#F25022"/><rect x="12.5" y="2" width="9.5" height="9.5" fill="#7FBA00"/><rect x="2" y="12.5" width="9.5" height="9.5" fill="#00A4EF"/><rect x="12.5" y="12.5" width="9.5" height="9.5" fill="#FFB900"/></svg>`,
  yahoo: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#6001D2"/><text x="12" y="17" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="13" fill="#ffffff">Y!</text></svg>`,
  email: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="12" fill="#4f8cff"/><g fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="14" height="10" rx="2"/><path d="M5.5 8.5l6.5 5 6.5-5"/></g></svg>`
};
const USER_ICON = `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>`;
const PROVIDERS = {
  google: { label: "Google" },
  microsoft: { label: "Microsoft" },
  yahoo: { label: "Yahoo" },
  email: { label: "Email" }
};
const PROFILE_COLORS = [
  ["#7c5cff", "#4f8cff"], ["#ff6b9a", "#ff9a5c"], ["#1fb89a", "#4fb8ff"],
  ["#f5a623", "#f76b1c"], ["#8e44ad", "#e056a0"], ["#2d9cdb", "#6fcf97"]
];

const state = {
  ...DEFAULT_PROFILE_SETTINGS,
  hardwareAccel: true,
  blockedCount: 0,
  activeSettingsSection: null,
  // Profiles: each one has its own history, bookmarks, downloads, settings, start-page sites and login session.
  profiles: [],
  activeProfileId: null,
  lastRealProfileId: null,
  editingProfileId: null,
  confirmDeleteId: null,
  tabs: [],
  activeTabId: null,
  history: [],
  bookmarks: [],
  pinned: [],
  downloads: [],
  extensions: [
    { name: "Dark Reader", status: "Enabled" },
    { name: "uBlock Lite", status: "Enabled" }
  ],
  activeDrawer: null,
  update: { state: "idle" }
};

const tabStrip = document.getElementById("tabStrip");
const newTabBtn = document.getElementById("newTabBtn");
const backBtn = document.getElementById("backBtn");
const fwdBtn = document.getElementById("fwdBtn");
const reloadBtn = document.getElementById("reloadBtn");
const homeBtn = document.getElementById("homeBtn");
const bookmarkBtn = document.getElementById("bookmarkBtn");
const lockIcon = document.getElementById("lockIcon");
const urlForm = document.getElementById("urlForm");
const urlInput = document.getElementById("urlInput");
const viewport = document.getElementById("viewport");
const drawer = document.getElementById("drawer");
const drawerTitle = document.getElementById("drawerTitle");
const drawerList = document.getElementById("drawerList");
const closeDrawerBtn = document.getElementById("closeDrawerBtn");
// The status bar was removed; these detached elements just swallow status messages.
const statusLeft = document.createElement("span");
const statusRight = document.createElement("span");
const profileBtn = document.getElementById("profileBtn");
const accountMenu = document.getElementById("accountMenu");
const pageSnapshot = document.getElementById("pageSnapshot");
const profileBtnAvatar = document.getElementById("profileBtnAvatar");
const menuAvatar = document.getElementById("menuAvatar");
const authBackdrop = document.getElementById("authBackdrop");
const authBody = document.getElementById("authBody");

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */
let saveTimer = null;

function activeProfile() {
  return state.profiles.find((p) => p.id === state.activeProfileId) || null;
}

// Copy the working data (state.*) back into the active profile's record.
function captureActive() {
  const p = activeProfile();
  if (!p) return;
  const s = {};
  PROFILE_SETTING_KEYS.forEach((k) => { s[k] = state[k]; });
  p.settings = s;
  p.bookmarks = state.bookmarks;
  p.history = state.history;
  p.downloads = state.downloads;
  p.pinned = state.pinned;
}

// Load a profile's data into the working state.
function loadProfileIntoState(p) {
  Object.assign(state, DEFAULT_PROFILE_SETTINGS, p.settings || {});
  if (!["Dark", "Midnight", "Light"].includes(state.themeMode)) state.themeMode = "Dark";
  if (!["off", "low", "on"].includes(state.energyMode)) state.energyMode = "off";
  if (!["fresh", "restore"].includes(state.startupMode)) state.startupMode = "fresh";
  state.bookmarks = Array.isArray(p.bookmarks) ? p.bookmarks : [];
  state.history = Array.isArray(p.history) ? p.history : [];
  state.pinned = Array.isArray(p.pinned) ? p.pinned : [];
  state.downloads = (Array.isArray(p.downloads) ? p.downloads : []).map((d) =>
    d.status === "progressing" ? { ...d, status: "interrupted" } : d
  );
  p.bookmarks = state.bookmarks;
  p.history = state.history;
  p.pinned = state.pinned;
  p.downloads = state.downloads;
}

function saveStore() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushStore, 250);
}

function flushStore() {
  captureActive();
  const cur = activeProfile();
  const real = state.profiles.filter((p) => !p.guest); // guest sessions are never saved
  const activeId = cur && !cur.guest ? cur.id : state.lastRealProfileId;
  api.saveStore({
    version: 2,
    hardwareAccel: state.hardwareAccel,
    activeProfileId: activeId,
    profiles: real.map((p) => ({
      id: p.id,
      name: p.name,
      partition: p.partition,
      colorIdx: p.colorIdx,
      account: p.account || null,
      settings: p.settings,
      bookmarks: p.bookmarks,
      history: p.history,
      downloads: p.downloads,
      pinned: p.pinned,
      openTabs: p.id === activeId
        ? state.tabs.map((tb) => tb.url).filter((u) => typeof u === "string").slice(0, 40)
        : (p.lastTabs && p.lastTabs.length ? p.lastTabs : p.openTabs || []).slice(0, 40)
    }))
  });
}

function applySettings() {
  api.applySettings({
    blockTrackers: state.blockTrackers,
    language: state.language,
    theme: state.themeMode,
    searchUrl: state.searchEngineUrl,
    pinned: state.pinned,
    sendDnt: state.sendDnt,
    pageZoom: state.pageZoom,
    energySaver: energyActive(),
    blockPasskeys: state.blockPasskeys
  });
}

function applyTheme() {
  document.body.classList.toggle("theme-midnight", state.themeMode === "Midnight");
  document.body.classList.toggle("theme-light", state.themeMode === "Light");
  applyAccessibility();
}

/* Energy saver: on, or automatically when the battery is at 20% or less and not charging */
const APP_START = Date.now();
let battery = null;
function energyActive() {
  if (state.energyMode === "on") return true;
  return state.energyMode === "low" && !!battery && !battery.charging && battery.level <= 0.2;
}
function refreshEnergy() {
  applyAccessibility();
  applySettings();
}
function initBattery() {
  if (!navigator.getBattery) return;
  navigator.getBattery().then((b) => {
    battery = b;
    ["levelchange", "chargingchange"].forEach((ev) => b.addEventListener(ev, () => { if (state.energyMode === "low") refreshEnergy(); }));
    if (state.energyMode === "low") refreshEnergy();
  }).catch(() => {});
}

function applyAccessibility() {
  document.body.classList.toggle("energy-saver", energyActive());
  document.body.classList.toggle("reduce-motion", !!state.reduceMotion);
  document.body.classList.toggle("high-contrast", !!state.highContrast);
  document.body.classList.toggle("focus-outlines", state.focusOutlines === true);
}

/* Small building blocks shared by the branded settings panels */
function heroHtml(iconPaths, title, text) {
  return `<div class="panel-hero"><span class="hero-ic"><svg viewBox="0 0 24 24">${iconPaths}</svg></span><div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p></div></div>`;
}

function switchRowHtml(id, title, desc, on) {
  return `<button id="${id}" class="switch-row${on ? " is-on" : ""}" type="button" role="switch" aria-checked="${on ? "true" : "false"}">
    <span class="switch-text"><span class="switch-title">${escapeHtml(title)}</span><span class="switch-desc">${escapeHtml(desc)}</span></span>
    <span class="switch${on ? " on" : ""}"></span></button>`;
}

function flashEl(el) {
  if (!el) return;
  el.classList.remove("flash");
  void el.offsetWidth;
  el.classList.add("flash");
}

// A switch that animates in place (no panel re-render), so the knob slides and glows.
function bindSwitch(id, key, after) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener("click", () => {
    state[key] = !state[key];
    const on = !!state[key];
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-checked", on ? "true" : "false");
    btn.querySelector(".switch").classList.toggle("on", on);
    btn.classList.remove("pop");
    void btn.offsetWidth;
    btn.classList.add("pop");
    if (after) after(on);
    saveStore();
  });
}

function flashButton(btn, doneText, originalText) {
  if (!btn) return;
  btn.textContent = doneText;
  btn.classList.remove("done");
  void btn.offsetWidth;
  btn.classList.add("done");
  setTimeout(() => { if (btn.isConnected) { btn.textContent = originalText; btn.classList.remove("done"); } }, 1700);
}

function genPassword(len = 18) {
  const sets = ["abcdefghijkmnopqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789", "!@#$%^&*-_=+?"];
  const all = sets.join("");
  const rnd = (n) => { const a = new Uint32Array(1); let x; do { crypto.getRandomValues(a); x = a[0]; } while (x >= 4294967296 - (4294967296 % n)); return x % n; };
  const out = sets.map((st) => st[rnd(st.length)]);
  while (out.length < len) out.push(all[rnd(all.length)]);
  for (let i = out.length - 1; i > 0; i--) { const j = rnd(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out.join("");
}

function kbdRowsHtml(rows) {
  return `<div class="kbd-list">${rows
    .map(([label, keys]) => `<div class="kbd-row"><span>${escapeHtml(label)}</span><span>${keys.map((k) => `<kbd>${escapeHtml(k)}</kbd>`).join("")}</span></div>`)
    .join("")}</div>`;
}

const SHORTCUTS = [
  ["New tab", ["Ctrl", "T"]],
  ["Close tab", ["Ctrl", "W"]],
  ["Next / previous tab", ["Ctrl", "Tab"]],
  ["Address bar", ["Ctrl", "L"]],
  ["Reload", ["Ctrl", "R"]],
  ["Back / forward", ["Alt", "← →"]],
  ["Bookmark this page", ["Ctrl", "D"]],
  ["Open bookmarks", ["Ctrl", "Shift", "B"]],
  ["History", ["Ctrl", "H"]],
  ["Downloads", ["Ctrl", "J"]],
  ["Zoom in / out / reset", ["Ctrl", "+ − 0"]],
  ["Developer tools", ["F12"]]
];

/* ------------------------------------------------------------------ */
/* Keep the native page view aligned with the viewport box             */
/* ------------------------------------------------------------------ */
let boundsRaf = 0;
function syncBounds() {
  cancelAnimationFrame(boundsRaf);
  boundsRaf = requestAnimationFrame(() => {
    const r = viewport.getBoundingClientRect();
    api.setBounds({
      x: Math.round(r.left),
      y: Math.round(r.top),
      width: Math.round(r.width),
      height: Math.round(r.height)
    });
  });
}
new ResizeObserver(syncBounds).observe(viewport);
window.addEventListener("resize", syncBounds);

function triggerDrawerContentAnimation() {
  drawerList.classList.remove("panel-animate");
  void drawerList.offsetWidth;
  drawerList.classList.add("panel-animate");
}

/* ------------------------------------------------------------------ */
/* URL helpers                                                         */
/* ------------------------------------------------------------------ */
function normalizeUrl(raw) {
  const t = raw.trim();
  if (!t) return state.homepage;
  if (/^browser:\/\/home\/?$/i.test(t)) return HOME_URL;
  if (/^(https?|file):\/\//i.test(t)) return t;
  if (/^localhost(:\d+)?([/?#].*)?$/i.test(t) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?([/?#].*)?$/.test(t)) {
    return "http://" + t;
  }
  if (!/\s/.test(t) && /^[^\s/]+\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(t)) return "https://" + t;
  return buildSearchUrl(t);
}

function deriveTitle(url) {
  if (url === HOME_URL) return "New Tab";
  try {
    const u = new URL(url);
    if (u.searchParams.get("q") && /search|duckduckgo|bing|ecosia|startpage/i.test(u.hostname + u.pathname)) {
      return "Search: " + u.searchParams.get("q");
    }
    return u.hostname.replace(/^www\./, "") || url;
  } catch {
    return url;
  }
}

function tabLabel(tab) {
  if (tab.title && tab.title !== tab.url) return tab.title;
  if (tab.loading && !tab.title) return "Loading…";
  return deriveTitle(tab.url);
}

function getTab(id) {
  return state.tabs.find((t) => t.id === id) || null;
}

function getActiveTab() {
  return getTab(state.activeTabId);
}

/* ------------------------------------------------------------------ */
/* Tab actions (real pages live in the main process)                   */
/* ------------------------------------------------------------------ */
let focusUrlForTab = null;

function createTab(url = state.homepage) {
  api.createTab(normalizeUrl(url || HOME_URL));
}

function activateTab(id) {
  if (id === state.activeTabId) return;
  state.activeTabId = id;
  api.activateTab(id);
  renderAll();
}

const closingTabs = new Set();

function quitBrowser() {
  if (state.startupMode === "restore") state.tabs = []; // closed on purpose: next start is a fresh start
  flushStore();
  setTimeout(() => api.quit(), 120);
}

function closeTab(id, event) {
  if (event) event.stopPropagation();
  if (closingTabs.has(id)) return;
  if (state.tabs.length === 1) { quitBrowser(); return; } // closing the only tab closes Dream
  const el = tabEls.get(id);
  const still = document.body.classList.contains("reduce-motion") || document.body.classList.contains("energy-saver");
  if (el && !still) {
    closingTabs.add(id);
    if (state.activeTabId === id) {
      // Switch to the neighbouring tab right away; only the closing animation finishes afterwards.
      const i = state.tabs.findIndex((x) => x.id === id);
      const neighbour = state.tabs[i > 0 ? i - 1 : i + 1];
      if (neighbour) activateTab(neighbour.id);
    }
    el.classList.add("closing"); // shrink + fade, then really close
    setTimeout(() => { closingTabs.delete(id); doCloseTab(id); }, 190);
    return;
  }
  doCloseTab(id);
}

function doCloseTab(id) {
  if (state.tabs.length === 1) return;
  const idx = state.tabs.findIndex((t) => t.id === id);
  if (idx === -1) return;
  const wasActive = state.activeTabId === id;
  state.tabs.splice(idx, 1);
  let next = null;
  if (wasActive) {
    next = state.tabs[Math.max(0, idx - 1)];
    state.activeTabId = next.id;
  }
  api.closeTab(id, next ? next.id : null);
  renderAll();
}

function cycleTab(step) {
  if (state.tabs.length < 2) return;
  const idx = state.tabs.findIndex((t) => t.id === state.activeTabId);
  const next = state.tabs[(idx + step + state.tabs.length) % state.tabs.length];
  activateTab(next.id);
}

function navigateActiveTab(rawUrl) {
  const tab = getActiveTab();
  if (!tab) return;
  const url = normalizeUrl(rawUrl);
  statusLeft.textContent = "Loading " + url;
  api.navigate(tab.id, url);
}

function recordHistory(url, title) {
  if (!url || url === HOME_URL) return;
  const top = state.history[0];
  if (top && top.url === url) {
    top.ts = Date.now();
    if (title) top.title = title;
  } else {
    state.history.unshift({ title: title || deriveTitle(url), url, ts: Date.now() });
    if (state.history.length > 1000) state.history.pop();
  }
  saveStore();
  if (state.activeDrawer === "history") renderDrawer(false);
}

function goBack() {
  const tab = getActiveTab();
  if (tab && tab.canGoBack) api.goBack(tab.id);
}

function goForward() {
  const tab = getActiveTab();
  if (tab && tab.canGoForward) api.goForward(tab.id);
}

function goHome() {
  navigateActiveTab(state.homepage);
}

function reloadPage() {
  const tab = getActiveTab();
  if (!tab) return;
  statusLeft.textContent = "Reloading " + tab.url;
  api.reload(tab.id);
}

function toggleBookmark() {
  const tab = getActiveTab();
  if (!tab) return;
  const i = state.bookmarks.findIndex((b) => b.url === tab.url);
  if (i >= 0) {
    state.bookmarks.splice(i, 1);
    statusLeft.textContent = "Bookmark removed";
  } else {
    state.bookmarks.push({ title: tabLabel(tab), url: tab.url });
    statusLeft.textContent = "Bookmark added";
  }
  saveStore();
  renderToolbar(false);
  if (state.activeDrawer === "bookmarks") renderDrawer(false);
}

/* ------------------------------------------------------------------ */
/* Drawers & menus                                                     */
/* ------------------------------------------------------------------ */
function toggleDrawer(name) {
  state.activeDrawer = state.activeDrawer === name ? null : name;
  if (state.activeDrawer === "settings") {
    state.activeSettingsSection = null;
  }
  renderDrawer(true);
}

function openDrawer(name) {
  state.activeDrawer = name;
  if (name === "settings") {
    state.activeSettingsSection = null;
  }
  renderDrawer(true);
}

let overlayOn = false;
function setOverlay(on) {
  on = !!on;
  if (on === overlayOn) return;
  overlayOn = on;
  api.setOverlay(on);
}

// The account menu is drawn by its own transparent layer above the page (see main.js), so the page keeps running.
function closeAccountMenu() {
  if (!profileBtn.classList.contains("open") && !extMenuBtn.classList.contains("active-tool")) return;
  profileBtn.classList.remove("open");
  extMenuBtn.classList.remove("active-tool");
  api.menuHide();
}

function toggleAccountMenu(e) {
  e.stopPropagation();
  const willOpen = !profileBtn.classList.contains("open");
  extMenuBtn.classList.remove("active-tool");
  profileBtn.classList.toggle("open", willOpen);
  if (willOpen) api.menuShow({ html: accountMenu.innerHTML, bodyClass: document.body.className });
  else api.menuHide();
}

/* ---- Extensions button in the toolbar: a small panel under the button (no big side panel) ---- */
const extMenuBtn = document.getElementById("extMenuBtn");
let extConfirmUid = null;

function extMenuHtml(items) {
  const rows = items.map((it) => {
    const avatar = it.icon
      ? `<img class="ext-img" src="${escapeHtml(it.icon)}" alt="" />`
      : `<span class="ext-letter">${escapeHtml((it.name || "?").charAt(0).toUpperCase())}</span>`;
    const sub = it.enabled ? (it.running ? "On" : "Starts on the next page") : "Off";
    const confirming = extConfirmUid === it.uid;
    return `<div class="ext-row">
      ${avatar}
      <div class="ext-info"><div class="ext-name">${escapeHtml(it.name)}<small>${escapeHtml(it.version)}</small></div><div class="ext-sub">${escapeHtml(sub)}</div></div>
      <button class="ext-sw" data-menu-action="ext-${it.enabled ? "off" : "on"}:${it.uid}" title="${it.enabled ? "Turn off" : "Turn on"}"><span class="switch${it.enabled ? " on" : ""}"></span></button>
      <div class="ext-btns">
        ${it.enabled && it.running && it.hasOptions ? `<button class="profile-mini" data-menu-action="ext-options:${it.uid}" type="button">Options</button>` : ""}
        ${it.enabled && it.running && it.hasPopup ? `<button class="profile-mini" data-menu-action="ext-popup:${it.uid}" type="button">Open</button>` : ""}
        <button class="profile-mini ${confirming ? "confirm" : "danger"}" data-menu-action="ext-remove${confirming ? "yes" : ""}:${it.uid}" type="button">${confirming ? "Confirm?" : "Remove"}</button>
      </div>
    </div>`;
  }).join("");
  const guest = !!(activeProfile() && activeProfile().guest);
  return `<div class="ext-head">Extensions<span>${items.length} installed</span></div>
    ${guest ? '<div class="ext-empty">Guest sessions can\'t use extensions.</div>' : rows || '<div class="ext-empty">No extensions yet.<br/>Open the Chrome Web Store and press the purple “Add to Dream” button on any extension.</div>'}
    ${guest ? "" : `<div class="ext-foot">
      <button class="profile-mini" data-menu-action="ext-store" type="button">Chrome Web Store</button>
      <button class="profile-mini" data-menu-action="ext-folder" type="button">Load folder…</button>
    </div>`}`;
}

async function showExtMenu(noAnim) {
  let items = [];
  try { items = await api.extList(); } catch { items = []; }
  const rect = extMenuBtn.getBoundingClientRect();
  extMenuBtn.classList.add("active-tool");
  profileBtn.classList.remove("open");
  api.menuShow({
    html: extMenuHtml(items),
    bodyClass: document.body.className,
    anchorRight: Math.max(8, Math.round(window.innerWidth - rect.right)),
    kind: "ext",
    noAnim: !!noAnim
  });
}

function closeExtMenu() {
  if (!extMenuBtn.classList.contains("active-tool")) return;
  extMenuBtn.classList.remove("active-tool");
  extConfirmUid = null;
  api.menuHide();
}

extMenuBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  if (extMenuBtn.classList.contains("active-tool")) closeExtMenu();
  else showExtMenu(false);
});

async function handleExtAction(action) {
  const i = action.indexOf(":");
  const cmd = i < 0 ? action : action.slice(0, i);
  const uid = i < 0 ? "" : action.slice(i + 1);
  if (cmd === "ext-on" || cmd === "ext-off") {
    await api.extToggle(uid, cmd === "ext-on");
    showExtMenu(true);
  } else if (cmd === "ext-remove") {
    extConfirmUid = uid;
    showExtMenu(true);
    setTimeout(() => { if (extConfirmUid === uid && extMenuBtn.classList.contains("active-tool")) { extConfirmUid = null; showExtMenu(true); } }, 3000);
  } else if (cmd === "ext-removeyes") {
    extConfirmUid = null;
    await api.extRemove(uid);
    showExtMenu(true);
  } else {
    extMenuBtn.classList.remove("active-tool"); // the panel closes itself for these
    if (cmd === "ext-options") api.extOpen(uid, "options");
    else if (cmd === "ext-popup") api.extOpen(uid, "popup");
    else if (cmd === "ext-store") createTab("https://chromewebstore.google.com/");
    else if (cmd === "ext-folder") { const res = await api.extInstallFolder(); if (res && res.ok) showExtMenu(false); }
  }
}

/* ---- Updates ---- */
function updateSummary(u) {
  u = u || { state: "idle" };
  switch (u.state) {
    case "dev": return "Updates are checked in the installed Dream (not when started with npm start).";
    case "checking": return "Checking for updates…";
    case "downloading": return `Downloading Dream ${u.version || ""}… ${u.percent || 0}%`;
    case "ready": return `Dream ${u.version || ""} is ready. Restart to install it.`;
    case "none": return "Dream is up to date.";
    case "error": return "Couldn't check for updates: " + (u.error || "unknown problem");
    default: return "Dream checks for updates by itself and installs them when you restart.";
  }
}

function updateBlockHtml() {
  return `<div class="section-label">Updates</div>
    <div class="setting-card-box" data-upd="text"></div>
    <div class="quick-actions">
      <button class="secondary-btn" data-upd="check" type="button">Check for updates</button>
      <button class="action-btn" data-upd="install" type="button" hidden>Restart to update</button>
    </div>`;
}

function refreshUpdateBlocks() {
  const u = state.update || { state: "idle" };
  document.querySelectorAll('[data-upd="text"]').forEach((el) => { el.textContent = updateSummary(u); });
  document.querySelectorAll('[data-upd="install"]').forEach((el) => { el.hidden = u.state !== "ready"; });
  document.querySelectorAll('[data-upd="check"]').forEach((el) => {
    el.disabled = u.state === "checking" || u.state === "downloading" || u.state === "dev";
    el.hidden = u.state === "ready";
  });
  const row = document.getElementById("menuUpdateRow");
  if (row) {
    row.hidden = u.state !== "ready";
    const txt = document.getElementById("menuUpdateText");
    if (txt) txt.textContent = u.version ? `Update ${u.version} ready - restart` : "Update ready - restart";
  }
  profileBtn.classList.toggle("has-update", u.state === "ready");
}

function bindUpdateBlock(root) {
  const c = root.querySelector('[data-upd="check"]');
  const i = root.querySelector('[data-upd="install"]');
  if (c) c.addEventListener("click", () => api.updateCheck());
  if (i) i.addEventListener("click", () => { flushStore(); setTimeout(() => api.updateInstall(), 150); });
  refreshUpdateBlocks();
}

function runMenuAction(action) {
  if (action === "update") { flushStore(); setTimeout(() => api.updateInstall(), 150); return; }
  if (action === "exit") { api.quit(); return; }
  if (action === "signin") { openAuth(); return; }
  openDrawer(action); // profiles, tabs, bookmarks, history, downloads, extensions, tools, help
}


/* ------------------------------------------------------------------ */
/* Interface language                                                  */
/* ------------------------------------------------------------------ */
const LANG_CODES = {
  "English (United States)": "en", "English (United Kingdom)": "en",
  "Romanian": "ro", "Deutsch": "de", "Français": "fr", "Español": "es"
};
const LANG_LIST = [
  ["English (United States)", "English (US)", "en-US", "EN"],
  ["English (United Kingdom)", "English (UK)", "en-GB", "EN"],
  ["Romanian", "Română", "ro-RO", "RO"],
  ["Deutsch", "Deutsch", "de-DE", "DE"],
  ["Français", "Français", "fr-FR", "FR"],
  ["Español", "Español", "es-ES", "ES"]
];
const I18N = {
  en: {
    tbNew: "New Tab", tbBack: "Back", tbFwd: "Forward", tbReload: "Reload", tbHome: "Homepage", tbHistory: "History",
    tbBookmarks: "Bookmarks Drawer", tbDownloads: "Downloads", tbSettings: "Settings", tbClose: "Close", tbAccount: "Account & Dream Menu",
    bmAdd: "Bookmark this page (Ctrl+D)", bmRemove: "Remove bookmark (Ctrl+D)",
    mProfiles: "Profiles", mTabs: "Tabs", mBookmarks: "Bookmarks", mHistory: "History", mDownloads: "Downloads",
    mExtensions: "Extensions", mTools: "More tools", mHelp: "Help & About", mExit: "Exit",
    aSignIn: "Sign in", aManage: "Manage", aNone: "Not signed in", aGuest: "Guest session",
    dSettings: "Settings", dHistory: "Browsing History", dBookmarks: "Bookmarks", dDownloads: "Downloads", dTabs: "Open Tabs",
    dProfiles: "Profiles", dHelp: "Help & About", dTools: "More Tools",
    sPasswords: "Passwords and autofill", sPrivacy: "Privacy, search, and services", sSearch: "Search engine", sAppearance: "Appearance",
    sDefault: "Default browser", sImport: "Import data", sStart: "Start, home, and new tab page", sLanguages: "Languages",
    sAccess: "Accessibility", sSystem: "System and performance", sReset: "Reset settings", sExt: "Extensions", sAbout: "About",
    backSettings: "Back to Settings",
    lHeroT: "Your language", lHeroP: "Choose the language of Dream's menus and the language websites are asked to show.",
    lChoose: "Language", lWeb: "Websites", lWebP: "Websites are asked for this language. Reload open tabs to see the change.", lReload: "Reload open tabs", lReloaded: "Tabs reloaded ✓",
    yHeroT: "Performance at a glance", yHeroP: "Live memory and CPU use of Dream, updated every two seconds.",
    yDream: "Dream memory", yCpu: "CPU", yProcs: "Processes", ySysMem: "System memory", yUsed: "used",
    yTabs: "Memory per tab", yTabsNote: "Tabs from the same site can share a process, so their numbers may overlap.", yClose: "Close",
    yPerf: "Performance", yAccel: "Hardware acceleration", yAccelD: "Uses your graphics card to draw pages faster. Needs a restart to apply.",
    yRestartMsg: "Restart Dream to apply the change.", yRestart: "Restart now", yCache: "Clear cache", yCacheDone: "Cache cleared ✓",
    yThisPc: "This PC", yOs: "System", yCores: "CPU cores", yEngine: "Engine", yUptime: "Dream running for", yGpu: "Graphics", yGpuOn: "Hardware accelerated", yGpuOff: "Software rendering", yLoading: "Loading…"
  },
  ro: {
    tbNew: "Filă nouă", tbBack: "Înapoi", tbFwd: "Înainte", tbReload: "Reîncarcă", tbHome: "Pagina de pornire", tbHistory: "Istoric",
    tbBookmarks: "Marcaje", tbDownloads: "Descărcări", tbSettings: "Setări", tbClose: "Închide", tbAccount: "Cont și meniul Dream",
    bmAdd: "Adaugă la marcaje (Ctrl+D)", bmRemove: "Elimină marcajul (Ctrl+D)",
    mProfiles: "Profiluri", mTabs: "File", mBookmarks: "Marcaje", mHistory: "Istoric", mDownloads: "Descărcări",
    mExtensions: "Extensii", mTools: "Mai multe instrumente", mHelp: "Ajutor și despre", mExit: "Ieșire",
    aSignIn: "Conectează-te", aManage: "Gestionează", aNone: "Neconectat", aGuest: "Sesiune de invitat",
    dSettings: "Setări", dHistory: "Istoricul navigării", dBookmarks: "Marcaje", dDownloads: "Descărcări", dTabs: "File deschise",
    dProfiles: "Profiluri", dHelp: "Ajutor și despre", dTools: "Mai multe instrumente",
    sPasswords: "Parole și completare automată", sPrivacy: "Confidențialitate, căutare și servicii", sSearch: "Motor de căutare", sAppearance: "Aspect",
    sDefault: "Browser implicit", sImport: "Importă date", sStart: "Pagina de start, acasă și filă nouă", sLanguages: "Limbi",
    sAccess: "Accesibilitate", sSystem: "Sistem și performanță", sReset: "Resetează setările", sExt: "Extensii", sAbout: "Despre",
    backSettings: "Înapoi la Setări",
    lHeroT: "Limba ta", lHeroP: "Alege limba meniurilor Dream și limba în care site-urile sunt rugate să afișeze conținutul.",
    lChoose: "Limbă", lWeb: "Site-uri web", lWebP: "Site-urilor li se cere această limbă. Reîncarcă filele deschise pentru a vedea schimbarea.", lReload: "Reîncarcă filele deschise", lReloaded: "File reîncărcate ✓",
    yHeroT: "Performanța dintr-o privire", yHeroP: "Memoria și procesorul folosite de Dream, actualizate la fiecare două secunde.",
    yDream: "Memorie Dream", yCpu: "Procesor", yProcs: "Procese", ySysMem: "Memoria sistemului", yUsed: "folosit",
    yTabs: "Memorie pe filă", yTabsNote: "Filele de pe același site pot folosi un proces comun, deci valorile se pot suprapune.", yClose: "Închide",
    yPerf: "Performanță", yAccel: "Accelerare hardware", yAccelD: "Folosește placa video pentru a desena paginile mai rapid. Necesită repornire.",
    yRestartMsg: "Repornește Dream pentru a aplica schimbarea.", yRestart: "Repornește acum", yCache: "Șterge memoria cache", yCacheDone: "Cache șters ✓",
    yThisPc: "Acest PC", yOs: "Sistem", yCores: "Nuclee procesor", yEngine: "Motor", yUptime: "Dream rulează de", yGpu: "Grafică", yGpuOn: "Accelerat hardware", yGpuOff: "Randare software", yLoading: "Se încarcă…"
  },
  de: {
    tbNew: "Neuer Tab", tbBack: "Zurück", tbFwd: "Vorwärts", tbReload: "Neu laden", tbHome: "Startseite", tbHistory: "Verlauf",
    tbBookmarks: "Lesezeichen", tbDownloads: "Downloads", tbSettings: "Einstellungen", tbClose: "Schließen", tbAccount: "Konto & Dream-Menü",
    bmAdd: "Lesezeichen hinzufügen (Strg+D)", bmRemove: "Lesezeichen entfernen (Strg+D)",
    mProfiles: "Profile", mTabs: "Tabs", mBookmarks: "Lesezeichen", mHistory: "Verlauf", mDownloads: "Downloads",
    mExtensions: "Erweiterungen", mTools: "Weitere Tools", mHelp: "Hilfe & Info", mExit: "Beenden",
    aSignIn: "Anmelden", aManage: "Verwalten", aNone: "Nicht angemeldet", aGuest: "Gastsitzung",
    dSettings: "Einstellungen", dHistory: "Browserverlauf", dBookmarks: "Lesezeichen", dDownloads: "Downloads", dTabs: "Offene Tabs",
    dProfiles: "Profile", dHelp: "Hilfe & Info", dTools: "Weitere Tools",
    sPasswords: "Passwörter und Autofill", sPrivacy: "Datenschutz, Suche und Dienste", sSearch: "Suchmaschine", sAppearance: "Darstellung",
    sDefault: "Standardbrowser", sImport: "Daten importieren", sStart: "Start-, Home- und Neuer-Tab-Seite", sLanguages: "Sprachen",
    sAccess: "Barrierefreiheit", sSystem: "System und Leistung", sReset: "Einstellungen zurücksetzen", sExt: "Erweiterungen", sAbout: "Über",
    backSettings: "Zurück zu Einstellungen",
    lHeroT: "Deine Sprache", lHeroP: "Wähle die Sprache der Dream-Menüs und die Sprache, in der Websites ihre Inhalte zeigen sollen.",
    lChoose: "Sprache", lWeb: "Websites", lWebP: "Websites werden nach dieser Sprache gefragt. Lade offene Tabs neu, um die Änderung zu sehen.", lReload: "Offene Tabs neu laden", lReloaded: "Tabs neu geladen ✓",
    yHeroT: "Leistung auf einen Blick", yHeroP: "Live-Speicher- und CPU-Nutzung von Dream, alle zwei Sekunden aktualisiert.",
    yDream: "Dream-Speicher", yCpu: "CPU", yProcs: "Prozesse", ySysMem: "Systemspeicher", yUsed: "belegt",
    yTabs: "Speicher pro Tab", yTabsNote: "Tabs derselben Website können einen Prozess teilen, daher können sich die Werte überschneiden.", yClose: "Schließen",
    yPerf: "Leistung", yAccel: "Hardwarebeschleunigung", yAccelD: "Nutzt deine Grafikkarte, um Seiten schneller darzustellen. Erfordert einen Neustart.",
    yRestartMsg: "Starte Dream neu, um die Änderung anzuwenden.", yRestart: "Jetzt neu starten", yCache: "Cache leeren", yCacheDone: "Cache geleert ✓",
    yThisPc: "Dieser PC", yOs: "System", yCores: "CPU-Kerne", yEngine: "Engine", yUptime: "Dream läuft seit", yGpu: "Grafik", yGpuOn: "Hardwarebeschleunigt", yGpuOff: "Software-Rendering", yLoading: "Wird geladen…"
  },
  fr: {
    tbNew: "Nouvel onglet", tbBack: "Précédent", tbFwd: "Suivant", tbReload: "Actualiser", tbHome: "Page d'accueil", tbHistory: "Historique",
    tbBookmarks: "Favoris", tbDownloads: "Téléchargements", tbSettings: "Paramètres", tbClose: "Fermer", tbAccount: "Compte et menu Dream",
    bmAdd: "Ajouter aux favoris (Ctrl+D)", bmRemove: "Supprimer le favori (Ctrl+D)",
    mProfiles: "Profils", mTabs: "Onglets", mBookmarks: "Favoris", mHistory: "Historique", mDownloads: "Téléchargements",
    mExtensions: "Extensions", mTools: "Autres outils", mHelp: "Aide et à propos", mExit: "Quitter",
    aSignIn: "Se connecter", aManage: "Gérer", aNone: "Non connecté", aGuest: "Session invité",
    dSettings: "Paramètres", dHistory: "Historique de navigation", dBookmarks: "Favoris", dDownloads: "Téléchargements", dTabs: "Onglets ouverts",
    dProfiles: "Profils", dHelp: "Aide et à propos", dTools: "Autres outils",
    sPasswords: "Mots de passe et saisie automatique", sPrivacy: "Confidentialité, recherche et services", sSearch: "Moteur de recherche", sAppearance: "Apparence",
    sDefault: "Navigateur par défaut", sImport: "Importer des données", sStart: "Pages de démarrage, d'accueil et nouvel onglet", sLanguages: "Langues",
    sAccess: "Accessibilité", sSystem: "Système et performances", sReset: "Réinitialiser les paramètres", sExt: "Extensions", sAbout: "À propos",
    backSettings: "Retour aux paramètres",
    lHeroT: "Votre langue", lHeroP: "Choisissez la langue des menus de Dream et celle que les sites web doivent afficher.",
    lChoose: "Langue", lWeb: "Sites web", lWebP: "Cette langue est demandée aux sites web. Actualisez les onglets ouverts pour voir le changement.", lReload: "Actualiser les onglets ouverts", lReloaded: "Onglets actualisés ✓",
    yHeroT: "Performances en un coup d'œil", yHeroP: "Utilisation de la mémoire et du processeur par Dream, mise à jour toutes les deux secondes.",
    yDream: "Mémoire de Dream", yCpu: "Processeur", yProcs: "Processus", ySysMem: "Mémoire du système", yUsed: "utilisée",
    yTabs: "Mémoire par onglet", yTabsNote: "Les onglets d'un même site peuvent partager un processus, leurs valeurs peuvent donc se recouper.", yClose: "Fermer",
    yPerf: "Performances", yAccel: "Accélération matérielle", yAccelD: "Utilise votre carte graphique pour afficher les pages plus vite. Nécessite un redémarrage.",
    yRestartMsg: "Redémarrez Dream pour appliquer le changement.", yRestart: "Redémarrer maintenant", yCache: "Vider le cache", yCacheDone: "Cache vidé ✓",
    yThisPc: "Ce PC", yOs: "Système", yCores: "Cœurs du processeur", yEngine: "Moteur", yUptime: "Dream fonctionne depuis", yGpu: "Graphismes", yGpuOn: "Accélération matérielle", yGpuOff: "Rendu logiciel", yLoading: "Chargement…"
  },
  es: {
    tbNew: "Nueva pestaña", tbBack: "Atrás", tbFwd: "Adelante", tbReload: "Recargar", tbHome: "Página de inicio", tbHistory: "Historial",
    tbBookmarks: "Marcadores", tbDownloads: "Descargas", tbSettings: "Configuración", tbClose: "Cerrar", tbAccount: "Cuenta y menú de Dream",
    bmAdd: "Añadir a marcadores (Ctrl+D)", bmRemove: "Quitar marcador (Ctrl+D)",
    mProfiles: "Perfiles", mTabs: "Pestañas", mBookmarks: "Marcadores", mHistory: "Historial", mDownloads: "Descargas",
    mExtensions: "Extensiones", mTools: "Más herramientas", mHelp: "Ayuda y acerca de", mExit: "Salir",
    aSignIn: "Iniciar sesión", aManage: "Administrar", aNone: "Sin iniciar sesión", aGuest: "Sesión de invitado",
    dSettings: "Configuración", dHistory: "Historial de navegación", dBookmarks: "Marcadores", dDownloads: "Descargas", dTabs: "Pestañas abiertas",
    dProfiles: "Perfiles", dHelp: "Ayuda y acerca de", dTools: "Más herramientas",
    sPasswords: "Contraseñas y autocompletar", sPrivacy: "Privacidad, búsqueda y servicios", sSearch: "Motor de búsqueda", sAppearance: "Apariencia",
    sDefault: "Navegador predeterminado", sImport: "Importar datos", sStart: "Inicio, página principal y nueva pestaña", sLanguages: "Idiomas",
    sAccess: "Accesibilidad", sSystem: "Sistema y rendimiento", sReset: "Restablecer configuración", sExt: "Extensiones", sAbout: "Acerca de",
    backSettings: "Volver a Configuración",
    lHeroT: "Tu idioma", lHeroP: "Elige el idioma de los menús de Dream y el idioma que se pide a los sitios web.",
    lChoose: "Idioma", lWeb: "Sitios web", lWebP: "A los sitios web se les pide este idioma. Recarga las pestañas abiertas para ver el cambio.", lReload: "Recargar pestañas abiertas", lReloaded: "Pestañas recargadas ✓",
    yHeroT: "Rendimiento de un vistazo", yHeroP: "Uso de memoria y CPU de Dream en vivo, actualizado cada dos segundos.",
    yDream: "Memoria de Dream", yCpu: "CPU", yProcs: "Procesos", ySysMem: "Memoria del sistema", yUsed: "en uso",
    yTabs: "Memoria por pestaña", yTabsNote: "Las pestañas del mismo sitio pueden compartir un proceso, así que sus cifras pueden solaparse.", yClose: "Cerrar",
    yPerf: "Rendimiento", yAccel: "Aceleración por hardware", yAccelD: "Usa tu tarjeta gráfica para dibujar las páginas más rápido. Requiere reiniciar.",
    yRestartMsg: "Reinicia Dream para aplicar el cambio.", yRestart: "Reiniciar ahora", yCache: "Borrar caché", yCacheDone: "Caché borrada ✓",
    yThisPc: "Este PC", yOs: "Sistema", yCores: "Núcleos de CPU", yEngine: "Motor", yUptime: "Dream lleva en marcha", yGpu: "Gráficos", yGpuOn: "Acelerado por hardware", yGpuOff: "Renderizado por software", yLoading: "Cargando…"
  }
};

Object.assign(I18N.en, {
  pHeroT: "Performance and energy", pHeroP: "See what Dream has open, save battery and keep pages running smoothly.",
  pTabs: "Open tabs", pBattery: "Battery", pRunning: "Running", pPlugged: "Plugged in", pCharging: "Charging", pOnBattery: "On battery",
  pEnergy: "Energy saver", pEnergyP: "Turns off Dream's animations, stops videos from autoplaying in new tabs and keeps background tabs throttled to save power.",
  pOff: "Off", pLow: "Battery low", pOn: "On",
  pActive: "Energy saver is active now.", pIdleLow: "Turns on by itself when the battery drops to 20% or less.", pIdleOff: "Energy saver is off.",
  pManage: "Manage tabs", pActiveTab: "Active"
});
Object.assign(I18N.ro, {
  pHeroT: "Performanță și energie", pHeroP: "Vezi ce are Dream deschis, economisește bateria și menține paginile fluide.",
  pTabs: "File deschise", pBattery: "Baterie", pRunning: "Pornit de", pPlugged: "Conectat la priză", pCharging: "Se încarcă", pOnBattery: "Pe baterie",
  pEnergy: "Economisire energie", pEnergyP: "Oprește animațiile din Dream, împiedică pornirea automată a videoclipurilor în filele noi și menține filele din fundal limitate pentru a economisi energie.",
  pOff: "Oprit", pLow: "Baterie scăzută", pOn: "Pornit",
  pActive: "Economisirea energiei este activă acum.", pIdleLow: "Se pornește automat când bateria ajunge la 20% sau mai puțin.", pIdleOff: "Economisirea energiei este oprită.",
  pManage: "Gestionează filele", pActiveTab: "Activă"
});
Object.assign(I18N.de, {
  pHeroT: "Leistung und Energie", pHeroP: "Sieh, was Dream geöffnet hat, spare Akku und halte Seiten flüssig.",
  pTabs: "Offene Tabs", pBattery: "Akku", pRunning: "Läuft seit", pPlugged: "Am Strom", pCharging: "Lädt", pOnBattery: "Im Akkubetrieb",
  pEnergy: "Energiesparmodus", pEnergyP: "Schaltet Dreams Animationen ab, verhindert automatisch startende Videos in neuen Tabs und drosselt Hintergrund-Tabs, um Strom zu sparen.",
  pOff: "Aus", pLow: "Akku schwach", pOn: "An",
  pActive: "Der Energiesparmodus ist jetzt aktiv.", pIdleLow: "Schaltet sich automatisch ein, wenn der Akku 20 % oder weniger hat.", pIdleOff: "Der Energiesparmodus ist aus.",
  pManage: "Tabs verwalten", pActiveTab: "Aktiv"
});
Object.assign(I18N.fr, {
  pHeroT: "Performances et énergie", pHeroP: "Voyez ce que Dream a d'ouvert, économisez la batterie et gardez des pages fluides.",
  pTabs: "Onglets ouverts", pBattery: "Batterie", pRunning: "En marche", pPlugged: "Branché", pCharging: "En charge", pOnBattery: "Sur batterie",
  pEnergy: "Économiseur d'énergie", pEnergyP: "Désactive les animations de Dream, empêche la lecture automatique des vidéos dans les nouveaux onglets et limite les onglets en arrière-plan pour économiser de l'énergie.",
  pOff: "Désactivé", pLow: "Batterie faible", pOn: "Activé",
  pActive: "L'économiseur d'énergie est actif.", pIdleLow: "S'active automatiquement quand la batterie atteint 20 % ou moins.", pIdleOff: "L'économiseur d'énergie est désactivé.",
  pManage: "Gérer les onglets", pActiveTab: "Actif"
});
Object.assign(I18N.es, {
  pHeroT: "Rendimiento y energía", pHeroP: "Mira qué tiene abierto Dream, ahorra batería y mantén las páginas fluidas.",
  pTabs: "Pestañas abiertas", pBattery: "Batería", pRunning: "En marcha", pPlugged: "Conectado", pCharging: "Cargando", pOnBattery: "Con batería",
  pEnergy: "Ahorro de energía", pEnergyP: "Desactiva las animaciones de Dream, evita que los vídeos se reproduzcan solos en pestañas nuevas y limita las pestañas en segundo plano para ahorrar energía.",
  pOff: "Desactivado", pLow: "Batería baja", pOn: "Activado",
  pActive: "El ahorro de energía está activo ahora.", pIdleLow: "Se activa solo cuando la batería llega al 20 % o menos.", pIdleOff: "El ahorro de energía está desactivado.",
  pManage: "Administrar pestañas", pActiveTab: "Activa"
});

Object.assign(I18N.en, { stTitle: "When Dream starts", stFresh: "Fresh start", stRestore: "Continue where I left off", stNote: "Choose what opens when you start Dream.", stCloseAll: "Close all tabs and start fresh", stDone: "Done ✓" });
Object.assign(I18N.ro, { stTitle: "La pornirea Dream", stFresh: "Început nou", stRestore: "Continuă de unde am rămas", stNote: "Alege ce se deschide când pornești Dream.", stCloseAll: "Închide toate filele și începe de la zero", stDone: "Gata ✓" });
Object.assign(I18N.de, { stTitle: "Beim Start von Dream", stFresh: "Neuer Start", stRestore: "Dort weitermachen, wo ich aufgehört habe", stNote: "Wähle, was beim Start von Dream geöffnet wird.", stCloseAll: "Alle Tabs schließen und neu starten", stDone: "Fertig ✓" });
Object.assign(I18N.fr, { stTitle: "Au démarrage de Dream", stFresh: "Nouveau départ", stRestore: "Reprendre là où je me suis arrêté", stNote: "Choisissez ce qui s'ouvre au démarrage de Dream.", stCloseAll: "Fermer tous les onglets et repartir de zéro", stDone: "Terminé ✓" });
Object.assign(I18N.es, { stTitle: "Al iniciar Dream", stFresh: "Inicio nuevo", stRestore: "Continuar donde lo dejé", stNote: "Elige qué se abre al iniciar Dream.", stCloseAll: "Cerrar todas las pestañas y empezar de cero", stDone: "Listo ✓" });

function t(key) {
  const code = LANG_CODES[state.language] || "en";
  return (I18N[code] && I18N[code][key]) || I18N.en[key] || key;
}

// Applies the interface language to the fixed parts of the window (toolbar, menu).
function applyLanguageUI() {
  document.documentElement.lang = LANG_CODES[state.language] || "en";
  const titles = {
    newTabBtn: "tbNew", backBtn: "tbBack", fwdBtn: "tbFwd", reloadBtn: "tbReload", homeBtn: "tbHome",
    historyToggleBtn: "tbHistory", downloadsToggleBtn: "tbDownloads",
    settingsToggleBtn: "tbSettings", closeDrawerBtn: "tbClose", extMenuBtn: "sExt"
  };
  Object.entries(titles).forEach(([id, key]) => {
    const el = document.getElementById(id);
    if (el) el.title = t(key);
  });
  const dl = document.getElementById("downloadsToggleBtn");
  if (dl) dl.textContent = t("tbDownloads");
  const st = document.getElementById("settingsToggleBtn");
  if (st) st.textContent = "⚙ " + t("tbSettings");
  const menuKeys = { tabs: "mTabs", bookmarks: "mBookmarks", history: "mHistory", downloads: "mDownloads", extensions: "mExtensions", tools: "mTools", help: "mHelp", exit: "mExit" };
  accountMenu.querySelectorAll("[data-menu-action]").forEach((btn) => {
    const key = menuKeys[btn.getAttribute("data-menu-action")];
    const label = btn.querySelector(".menu-left > span:last-child");
    if (key && label) label.textContent = t(key);
  });
  const pr = document.querySelector("#menuProfilesRow .menu-left > span");
  if (pr) pr.textContent = t("mProfiles");
}

function setAvatar(el, account) {
  if (!el) return;
  if (account) {
    el.classList.add("brand");
    el.innerHTML = ICONS[account.provider] || ICONS.email;
  } else {
    el.classList.remove("brand");
    el.innerHTML = USER_ICON;
  }
}

function syncProfileUI() {
  const p = activeProfile();
  const acc = p ? p.account : null;
  document.getElementById("profileBtnLabel").textContent = p ? p.name : "Account";
  profileBtn.title = acc ? `${p.name} - ${acc.email}` : t("tbAccount");
  setAvatar(profileBtnAvatar, acc);
  setAvatar(menuAvatar, acc);
  document.getElementById("menuProfileName").textContent = acc ? (acc.name || acc.email) : (p ? p.name : "Account");
  document.getElementById("menuAccountEmail").textContent = acc ? acc.email : (p && p.guest ? t("aGuest") : t("aNone"));
  document.getElementById("menuSignInState").textContent = acc ? t("aManage") : t("aSignIn");
}

/* ------------------------------------------------------------------ */
/* Profiles                                                            */
/* ------------------------------------------------------------------ */
function newProfileRecord(name, opts = {}) {
  const id = (opts.guest ? "guest-" : "p") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return {
    id,
    name,
    guest: !!opts.guest,
    partition: opts.partition || (opts.guest ? "dream-guest-" + id : "persist:dream-" + id),
    colorIdx: Math.floor(Math.random() * PROFILE_COLORS.length),
    account: null,
    settings: { ...DEFAULT_PROFILE_SETTINGS, ...(opts.settings || {}) },
    bookmarks: [],
    history: [],
    downloads: [],
    pinned: [],
    openTabs: [],
    lastTabs: []
  };
}

function profileAvatarHtml(prof) {
  if (prof.account) {
    return `<span class="account-avatar brand big">${ICONS[prof.account.provider] || ICONS.email}</span>`;
  }
  const c = PROFILE_COLORS[(prof.colorIdx || 0) % PROFILE_COLORS.length];
  const initial = escapeHtml((prof.name || "?").trim().charAt(0).toUpperCase() || "?");
  return `<span class="account-avatar big" style="background:linear-gradient(135deg,${c[0]},${c[1]})">${initial}</span>`;
}

async function startFresh() {
  const p = activeProfile();
  if (!p) return;
  try { await api.switchProfile(p.partition); } catch { /* ignore */ }
  p.lastTabs = [];
  state.tabs = [];
  state.activeTabId = null;
  for (const el of tabEls.values()) el.remove();
  tabEls.clear();
  createTab(state.homepage);
  saveStore();
  renderAll();
}

let switchingProfile = false;

async function switchProfile(id) {
  if (switchingProfile || id === state.activeProfileId) return;
  const target = state.profiles.find((p) => p.id === id);
  if (!target) return;
  switchingProfile = true;
  try {
    const cur = activeProfile();
    if (cur) {
      captureActive();
      cur.lastTabs = state.tabs.map((t) => t.url);
    }
    if (auth.open) {
      auth.busy = null;
      closeAuth();
    }
    state.activeProfileId = id;
    if (!target.guest) state.lastRealProfileId = id;
    loadProfileIntoState(target);
    state.editingProfileId = null;
    state.confirmDeleteId = null;

    await api.switchProfile(target.partition); // main process closes the old tabs and swaps the login session
    state.tabs = [];
    state.activeTabId = null;
    for (const el of tabEls.values()) el.remove();
    tabEls.clear();

    applyTheme();
    applySettings();
    applyLanguageUI();
    syncProfileUI();
    const urls = target.lastTabs && target.lastTabs.length ? target.lastTabs.slice(0, 20) : [state.homepage];
    urls.forEach((u) => createTab(u));

    if (cur && cur.guest) {
      state.profiles = state.profiles.filter((p) => p.id !== cur.id);
      api.deleteProfile(cur.partition);
    }
    saveStore();
    renderAll();
    statusLeft.textContent = "Switched to profile: " + target.name;
  } finally {
    switchingProfile = false;
  }
}

async function createProfile(rawName) {
  const real = state.profiles.filter((p) => !p.guest);
  const name = (rawName || "").trim().slice(0, 30) || "Profile " + (real.length + 1);
  const rec = newProfileRecord(name, { settings: { themeMode: state.themeMode } });
  state.profiles.push(rec);
  flushStore();
  await switchProfile(rec.id);
}

async function startGuest() {
  let guest = state.profiles.find((p) => p.guest);
  if (!guest) {
    guest = newProfileRecord("Guest", { guest: true, settings: { themeMode: state.themeMode } });
    state.profiles.push(guest);
  }
  await switchProfile(guest.id);
}

function renameProfile(id, rawName) {
  const prof = state.profiles.find((p) => p.id === id);
  const name = (rawName || "").trim().slice(0, 30);
  if (prof && name) prof.name = name;
  state.editingProfileId = null;
  saveStore();
  syncProfileUI();
  renderDrawer(false);
}

async function deleteProfile(id) {
  const prof = state.profiles.find((p) => p.id === id);
  if (!prof) return;
  const real = state.profiles.filter((p) => !p.guest);
  if (!prof.guest && real.length <= 1) return;
  state.confirmDeleteId = null;
  if (id === state.activeProfileId) {
    const other = state.profiles.find((p) => p.id !== id && !p.guest);
    if (!other) return;
    await switchProfile(other.id);
  }
  state.profiles = state.profiles.filter((p) => p.id !== id);
  api.deleteProfile(prof.partition);
  api.vaultClear(prof.id);
  saveStore();
  renderDrawer(false);
}

/* ------------------------------------------------------------------ */
/* Sign-in panel                                                       */
/* ------------------------------------------------------------------ */
const auth = { open: false, view: "main", busy: null, msg: "", pendingProvider: null };

function providerForEmail(email) {
  const d = String(email).split("@")[1] || "";
  if (/^(gmail|googlemail)\.com$/i.test(d)) return "google";
  if (/^(outlook|hotmail|live|msn)\.[a-z.]+$/i.test(d)) return "microsoft";
  if (/^(yahoo|ymail|rocketmail)\.[a-z.]+$/i.test(d)) return "yahoo";
  return "email";
}

function nameFromEmail(email) {
  return String(email).split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 40);
}

function openAuth() {
  auth.open = true;
  auth.view = "main";
  auth.busy = null;
  auth.msg = "";
  auth.pendingProvider = null;
  authBackdrop.hidden = false;
  renderAuth();
  setOverlay(true); // the page view is a native layer, hide it so the panel is visible
}

function closeAuth() {
  if (!auth.open || auth.busy) return;
  auth.open = false;
  authBackdrop.hidden = true;
  setOverlay(false);
}

function setAccount(acc) {
  const p = activeProfile();
  if (!p) return;
  p.account = acc;
  auth.view = "main";
  auth.msg = "";
  auth.pendingProvider = null;
  syncProfileUI();
  saveStore();
  if (state.activeDrawer === "profiles") renderDrawer(false);
  renderAuth();
}

async function startSignIn(provider) {
  auth.busy = provider;
  auth.msg = "";
  renderAuth();
  let r = null;
  try {
    r = await api.authSignIn(provider);
  } catch {
    r = { ok: false, error: "Sign-in failed. Please try again." };
  }
  auth.busy = null;
  if (!r || !r.ok) {
    auth.msg = r && r.error ? r.error : "Sign-in was cancelled.";
    renderAuth();
    return;
  }
  if (r.email) {
    setAccount({ provider: r.provider, email: r.email, name: r.name || nameFromEmail(r.email), verified: true });
  } else {
    // Signed in, but the address could not be read from the page: ask for it.
    auth.pendingProvider = r.provider;
    auth.view = "email";
    renderAuth();
  }
}

async function signOutAccount() {
  const p = activeProfile();
  if (!p || !p.account) return;
  const acc = p.account;
  p.account = null;
  syncProfileUI();
  saveStore();
  if (state.activeDrawer === "profiles") renderDrawer(false);
  renderAuth();
  if (acc.verified) {
    try { await api.authSignOut(acc.provider); } catch { /* ignore */ }
  }
}

function renderAuth() {
  if (!auth.open) return;
  const p = activeProfile();
  const acc = p ? p.account : null;
  const msg = auth.msg ? `<div class="auth-msg">${escapeHtml(auth.msg)}</div>` : "";
  let html = "";

  if (auth.busy) {
    const label = PROVIDERS[auth.busy].label;
    html = `
      <div class="auth-head"><div class="auth-logo">${ICONS[auth.busy]}</div><h2>Signing in with ${escapeHtml(label)}</h2></div>
      <p class="auth-sub">A ${escapeHtml(label)} sign-in window is open. Finish signing in there and Dream continues by itself. If the window doesn't close on its own after you sign in, just close it.</p>
      <div class="auth-spinner"></div>`;
  } else if (auth.view === "email") {
    const pending = auth.pendingProvider;
    html = `
      <div class="auth-head"><div class="auth-logo">${ICONS[pending || "email"]}</div>
        <h2>${pending ? "One last step" : "Sign in with email"}</h2></div>
      <p class="auth-sub">${pending
        ? `You're signed in to ${escapeHtml(PROVIDERS[pending].label)}. Dream couldn't read your address automatically, so type it to label this account.`
        : "Save your email address to this profile. This is a local account label: Dream doesn't check a password or send anything."}</p>
      ${msg}
      <input id="authEmail" class="setting-input" type="text" placeholder="you@example.com" autocomplete="off" spellcheck="false" />
      <input id="authName" class="setting-input" type="text" placeholder="Your name (optional)" maxlength="40" autocomplete="off" />
      <button id="authEmailGo" class="action-btn" type="button">Continue</button>
      ${pending ? "" : '<button id="authBack" class="secondary-btn" type="button">Back</button>'}`;
  } else if (acc) {
    const verified = !!acc.verified;
    html = `
      <div class="auth-head"><div class="auth-logo">${DREAM_LOGO_SVG.replace(/id="a(Bg|Moon|Cut)"/g, 'id="x$1"').replace(/#a(Bg|Moon|Cut)/g, "#x$1")}</div><h2>Your account</h2></div>
      <div class="auth-account">
        <span class="account-avatar brand">${ICONS[acc.provider] || ICONS.email}</span>
        <div class="auth-account-text">
          <span class="auth-account-name">${escapeHtml(acc.name || acc.email)}</span>
          <span class="auth-account-mail">${escapeHtml(acc.email)}</span>
          <span class="auth-account-kind">${verified ? "Signed in with " + escapeHtml(PROVIDERS[acc.provider].label) : "Email saved to this profile"}</span>
        </div>
      </div>
      <p class="auth-sub">Profile: <strong>${escapeHtml(p.name)}</strong>. ${verified
        ? "Websites from this provider (Gmail, YouTube, Outlook, Yahoo Mail...) stay signed in inside this profile only."
        : "Nothing is synced anywhere; the address is just kept with this profile."}</p>
      ${msg}
      <button id="authSignOutBtn" class="secondary-btn" type="button">Sign out</button>
      <button id="authDoneBtn" class="action-btn" type="button">Done</button>`;
  } else {
    html = `
      <div class="auth-head"><div class="auth-logo">${DREAM_LOGO_SVG.replace(/id="a(Bg|Moon|Cut)"/g, 'id="x$1"').replace(/#a(Bg|Moon|Cut)/g, "#x$1")}</div><h2>Sign in to Dream</h2></div>
      <p class="auth-sub">Add an account to the profile <strong>${escapeHtml(p ? p.name : "")}</strong>.${p && p.guest ? " Guest sessions are erased when you leave them." : ""}</p>
      ${msg}
      <div class="auth-providers">
        <button class="auth-provider" data-provider="google" type="button">${ICONS.google}<span>Continue with Google</span></button>
        <button class="auth-provider" data-provider="microsoft" type="button">${ICONS.microsoft}<span>Continue with Microsoft</span></button>
        <button class="auth-provider" data-provider="yahoo" type="button">${ICONS.yahoo}<span>Continue with Yahoo</span></button>
        <button class="auth-provider" data-provider="email" type="button">${ICONS.email}<span>Continue with another email</span></button>
      </div>
      <p class="auth-note">Google, Microsoft and Yahoo open their own secure sign-in page. Dream never sees your password.</p>`;
  }

  authBody.innerHTML = html;

  authBody.querySelectorAll(".auth-provider").forEach((btn) => {
    btn.addEventListener("click", () => {
      const provider = btn.getAttribute("data-provider");
      if (provider === "email") {
        auth.view = "email";
        auth.pendingProvider = null;
        auth.msg = "";
        renderAuth();
        const el = document.getElementById("authEmail");
        if (el) el.focus();
      } else {
        startSignIn(provider);
      }
    });
  });

  const go = document.getElementById("authEmailGo");
  if (go) {
    const submit = () => {
      const email = document.getElementById("authEmail").value.trim();
      const name = document.getElementById("authName").value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        auth.msg = "Please type a valid email address.";
        const keepName = name;
        renderAuth();
        document.getElementById("authName").value = keepName;
        document.getElementById("authEmail").focus();
        return;
      }
      const pending = auth.pendingProvider;
      setAccount({
        provider: pending || providerForEmail(email),
        email: email.slice(0, 200),
        name: (name || nameFromEmail(email)).slice(0, 60),
        verified: !!pending
      });
    };
    go.addEventListener("click", submit);
    authBody.querySelectorAll("input").forEach((i) =>
      i.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); })
    );
  }
  const back = document.getElementById("authBack");
  if (back) back.addEventListener("click", () => { auth.view = "main"; auth.msg = ""; renderAuth(); });
  const so = document.getElementById("authSignOutBtn");
  if (so) so.addEventListener("click", signOutAccount);
  const done = document.getElementById("authDoneBtn");
  if (done) done.addEventListener("click", closeAuth);
}

function normalizePinUrl(raw) {
  let u = String(raw || "").trim();
  if (!u || u.length > 2000) return null;
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    return new URL(u).href;
  } catch {
    return null;
  }
}

function syncToolButtons() {
  const map = {
    history: "historyToggleBtn",
    downloads: "downloadsToggleBtn",
    settings: "settingsToggleBtn"
  };
  Object.entries(map).forEach(([key, btnId]) => {
    const btn = document.getElementById(btnId);
    if (btn) btn.classList.toggle("active-tool", state.activeDrawer === key);
  });
}

/* ------------------------------------------------------------------ */
/* Rendering: tabs & toolbar                                           */
/* ------------------------------------------------------------------ */
const tabEls = new Map();

let tabsSaveTimer = null;
function noteTabsChanged() {
  if (state.startupMode !== "restore") return;
  clearTimeout(tabsSaveTimer);
  tabsSaveTimer = setTimeout(flushStore, 1200);
}
window.addEventListener("beforeunload", () => { if (state.startupMode === "restore") flushStore(); });

// Many tabs: shrink them (titles, then close buttons, drop away) instead of scrolling.
function updateTabDensity() {
  const first = tabStrip.querySelector(".tab:not(.closing)");
  if (!first) return;
  tabStrip.dataset.density = "";
  const n = state.tabs.length;
  if (n < 6) return;
  const room = tabStrip.clientWidth - 150 - 150 - 40; // brand, window buttons, new-tab button
  const per = room / n;
  tabStrip.dataset.density = per < 62 ? "icons" : per < 120 ? "tight" : "";
}
window.addEventListener("resize", () => updateTabDensity());

function renderTabs() {
  noteTabsChanged();
  requestAnimationFrame(updateTabDensity);
  const ids = new Set(state.tabs.map((t) => t.id));
  for (const [id, el] of tabEls) {
    if (!ids.has(id)) {
      el.remove();
      tabEls.delete(id);
    }
  }

  state.tabs.forEach((tab) => {
    let el = tabEls.get(tab.id);
    if (!el) {
      el = document.createElement("div");
      el.className = "tab";
      el.innerHTML = `
        <span class="tab-dot"></span>
        <img class="tab-favicon" alt="" hidden />
        <span class="tab-title"></span>
        <span class="tab-audio"></span>
        <button class="tab-close" title="Close Tab">×</button>
      `;
      el.addEventListener("click", () => activateTab(tab.id));
      el.addEventListener("auxclick", (e) => {
        if (e.button === 1) closeTab(tab.id, e);
      });
      el.querySelector(".tab-close").addEventListener("click", (e) => closeTab(tab.id, e));
      el.querySelector(".tab-audio").addEventListener("click", (e) => { e.stopPropagation(); api.tabToggleMute(tab.id); });
      el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        const idx = state.tabs.findIndex((x) => x.id === tab.id);
        api.tabMenu({
          id: tab.id,
          pinned: !!tab.pinned,
          canCloseOthers: state.tabs.some((x) => x.id !== tab.id && !x.pinned),
          canCloseRight: state.tabs.slice(idx + 1).some((x) => !x.pinned)
        });
      });
      el.querySelector(".tab-favicon").addEventListener("error", (e) => {
        e.target.hidden = true;
        el.querySelector(".tab-dot").style.display = "";
      });
      tabStrip.insertBefore(el, newTabBtn);
      tabEls.set(tab.id, el);
    }

    const label = tabLabel(tab);
    el.classList.toggle("active", tab.id === state.activeTabId);
    el.classList.toggle("pinned", !!tab.pinned);
    const au = el.querySelector(".tab-audio");
    au.classList.toggle("show", !!(tab.muted || tab.audible));
    au.title = tab.muted ? "Unmute tab" : "Mute tab";
    au.innerHTML = tab.muted ? TAB_AUDIO_SVGS.muted : TAB_AUDIO_SVGS.on;
    el.title = label;
    el.querySelector(".tab-title").textContent = label;

    const dot = el.querySelector(".tab-dot");
    const fav = el.querySelector(".tab-favicon");
    dot.classList.toggle("loading", !!tab.loading);
    if (tab.favicon && !tab.loading) {
      if (fav.getAttribute("src") !== tab.favicon) fav.src = tab.favicon;
      fav.hidden = false;
      dot.style.display = "none";
    } else {
      fav.hidden = true;
      dot.style.display = "";
    }
  });

  // Keep the tab strip in the same order as state.tabs (pinned tabs first), without touching it when nothing moved.
  const wanted = state.tabs.map((tb) => tabEls.get(tb.id)).filter(Boolean);
  const current = [...tabStrip.querySelectorAll(".tab")];
  if (wanted.length === current.length && wanted.some((el, i) => el !== current[i])) {
    wanted.forEach((el) => tabStrip.insertBefore(el, newTabBtn));
  }

  const active = getActiveTab();
  document.title = active ? tabLabel(active) + " - " + APP_NAME : APP_NAME;
}

const TAB_AUDIO_SVGS = {
  on: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
  muted: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M16 9l5 6"/><path d="M21 9l-5 6"/></svg>'
};

function pinTab(id) {
  const tab = getTab(id);
  if (!tab) return;
  tab.pinned = !tab.pinned;
  state.tabs = [...state.tabs.filter((x) => x.pinned), ...state.tabs.filter((x) => !x.pinned)];
  renderTabs();
}

const LOCK_SVGS = {
  secure: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>',
  home: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.5 2.4 3.6 5.2 3.6 8.5s-1.1 6.1-3.6 8.5c-2.5-2.4-3.6-5.2-3.6-8.5S9.5 5.9 12 3.5z"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path d="M12 4.5l9 15.5H3L12 4.5z"/><path d="M12 10.5v4"/><path d="M12 17.4h.01"/></svg>',
  error: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5"/><path d="M12 16.4h.01"/></svg>'
};

function setLockIcon(tab) {
  let kind = "warn";
  let tip = "Not secure";
  if (tab.failed) { kind = "error"; tip = "This page can't be reached"; }
  else if (tab.url === HOME_URL) { kind = "home"; tip = "Dream start page"; }
  else if (/^https:/i.test(tab.url)) { kind = "secure"; tip = "Connection is secure"; }
  if (lockIcon.dataset.kind === kind) return;
  lockIcon.dataset.kind = kind;
  lockIcon.className = "lock-icon " + kind;
  lockIcon.title = tip;
  lockIcon.innerHTML = LOCK_SVGS[kind];
}

function renderToolbar(force = false) {
  const tab = getActiveTab();
  if (!tab) return;
  if (force || document.activeElement !== urlInput) {
    urlInput.value = tab.url === HOME_URL ? "" : tab.url;
  }
  backBtn.disabled = !tab.canGoBack;
  fwdBtn.disabled = !tab.canGoForward;

  setLockIcon(tab);

  const isBookmarked = state.bookmarks.some((b) => b.url === tab.url);
  bookmarkBtn.classList.toggle("bookmarked", isBookmarked);
  bookmarkBtn.title = isBookmarked ? t("bmRemove") : t("bmAdd");
}

/* ------------------------------------------------------------------ */
/* Downloads helpers                                                   */
/* ------------------------------------------------------------------ */
function fmtBytes(n) {
  if (!n || n < 0) return "unknown size";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return (i ? n.toFixed(1) : n) + " " + units[i];
}

function downloadStatusLabel(d) {
  if (d.status === "progressing") {
    const pct = d.total ? Math.round((d.received / d.total) * 100) : null;
    return pct === null ? "Downloading…" : `Downloading ${pct}%`;
  }
  return { completed: "Complete", cancelled: "Cancelled", interrupted: "Failed" }[d.status] || d.status;
}


    function renderSettingsDrawer(animateSub = false) {
      drawerList.innerHTML = "";
      if (animateSub) triggerDrawerContentAnimation();

      if (state.activeSettingsSection) {
        const sec = state.activeSettingsSection;
        const wrap = document.createElement("div");

        if (sec === "passwords") {
          drawerTitle.textContent = t("sPasswords");
          const prof = activeProfile();
          const guest = !!(prof && prof.guest);
          wrap.innerHTML = `
            ${heroHtml('<rect x="4" y="10.5" width="16" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.2"/>', "Password vault", "Keep logins for this profile in a vault that is encrypted and locked to your Windows account. Passwords never leave this PC.")}
            <div class="stat-grid" style="grid-template-columns:1fr 1fr">
              <div class="stat"><b id="vaultCount">0</b><span>saved logins</span></div>
              <div class="stat"><b>Encrypted</b><span>${escapeHtml(prof ? prof.name : "profile")} vault</span></div>
            </div>
            <div class="section-label">Saved logins</div>
            <div id="vaultList"></div>
            <div class="section-label">Add a login</div>
            ${guest ? '<div class="setting-card-box">Guest sessions can\'t store passwords. Switch to a profile to use the vault.</div>' : `
            <div class="setting-group"><input id="vaultSite" class="setting-input" type="text" placeholder="Website (e.g. github.com)" autocomplete="off" spellcheck="false" maxlength="200" /></div>
            <div class="setting-group"><input id="vaultUser" class="setting-input" type="text" placeholder="Username or email" autocomplete="off" spellcheck="false" maxlength="200" /></div>
            <div class="setting-group vault-pass-row">
              <input id="vaultPass" class="setting-input" type="password" placeholder="Password" autocomplete="new-password" maxlength="200" />
              <button id="vaultShowBtn" class="profile-mini" type="button">Show</button>
              <button id="vaultGenBtn" class="profile-mini" type="button">Generate</button>
            </div>
            <div class="setting-group"><button id="vaultSaveBtn" class="action-btn" type="button">Save login</button></div>`}
            <div class="setting-card-box" id="vaultMsg" hidden></div>
            <div class="section-label">Autofill</div>
            <div class="setting-card-box">Dream doesn't fill in website forms for you yet. Use <strong>Copy</strong> on a saved login, then paste it into the page. Copied passwords are removed from your clipboard after 30 seconds.</div>
            <div class="setting-group">
              <button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);
          const vMsg = (t) => { const el = document.getElementById("vaultMsg"); if (!el) return; el.hidden = !t; el.textContent = t || ""; };
          const profId = prof ? prof.id : null;
          const renderVault = async () => {
            const host = document.getElementById("vaultList");
            if (!host || !profId) return;
            let r = null;
            try { r = await api.vaultList(profId); } catch { r = null; }
            if (!document.getElementById("vaultList")) return;
            const items = r && r.items ? r.items : [];
            document.getElementById("vaultCount").textContent = items.length;
            host.innerHTML = "";
            if (r && r.available === false) vMsg("Encryption isn't available on this PC, so new logins can't be saved.");
            if (!items.length) {
              host.innerHTML = '<div class="setting-card-box">No saved logins yet.</div>';
              return;
            }
            let confirmId = null;
            items.forEach((it) => {
              const row = document.createElement("div");
              row.className = "drawer-item vault-item";
              const letter = escapeHtml((it.site || "?").replace(/^https?:\/\//i, "").charAt(0).toUpperCase() || "?");
              row.innerHTML = `
                <span class="account-avatar big" style="background:linear-gradient(135deg,#7c5cff,#4f8cff)">${letter}</span>
                <div class="profile-text"><div class="vault-site">${escapeHtml(it.site)}</div><div class="sub vault-sub">${escapeHtml(it.user || "No username")}</div></div>
                <div class="vault-btns">
                  <button class="profile-mini" data-act="user" type="button">Copy user</button>
                  <button class="profile-mini" data-act="pass" type="button">Copy pass</button>
                  <button class="profile-mini" data-act="show" type="button">Show</button>
                  <button class="profile-mini danger" data-act="del" type="button">Delete</button>
                </div>`;
              row.style.cursor = "default";
              row.querySelectorAll("[data-act]").forEach((btn) => btn.addEventListener("click", async () => {
                const act = btn.getAttribute("data-act");
                const sub = row.querySelector(".vault-sub");
                if (act === "user" || act === "pass") {
                  const ok = await api.vaultCopy({ profileId: profId, id: it.id, what: act });
                  const orig = act === "user" ? "Copy user" : "Copy pass";
                  btn.textContent = ok ? "Copied ✓" : "Failed";
                  setTimeout(() => { if (btn.isConnected) btn.textContent = orig; }, 1400);
                } else if (act === "show") {
                  if (btn.dataset.shown === "1") {
                    sub.textContent = it.user || "No username";
                    btn.textContent = "Show";
                    btn.dataset.shown = "";
                    return;
                  }
                  const pw = await api.vaultReveal({ profileId: profId, id: it.id });
                  if (pw === null) return;
                  sub.textContent = pw;
                  btn.textContent = "Hide";
                  btn.dataset.shown = "1";
                  setTimeout(() => {
                    if (btn.isConnected && btn.dataset.shown === "1") { sub.textContent = it.user || "No username"; btn.textContent = "Show"; btn.dataset.shown = ""; }
                  }, 10000);
                } else if (act === "del") {
                  if (confirmId !== it.id) {
                    confirmId = it.id;
                    btn.textContent = "Confirm?";
                    btn.classList.add("confirm");
                    setTimeout(() => { if (btn.isConnected && confirmId === it.id) { confirmId = null; btn.textContent = "Delete"; btn.classList.remove("confirm"); } }, 3000);
                    return;
                  }
                  await api.vaultDelete({ profileId: profId, id: it.id });
                  row.classList.add("removing");
                  setTimeout(renderVault, 220);
                }
              }));
              host.appendChild(row);
            });
          };
          renderVault();

          const passInput = document.getElementById("vaultPass");
          if (passInput) {
            document.getElementById("vaultShowBtn").addEventListener("click", (e) => {
              const show = passInput.type === "password";
              passInput.type = show ? "text" : "password";
              e.currentTarget.textContent = show ? "Hide" : "Show";
            });
            document.getElementById("vaultGenBtn").addEventListener("click", () => {
              passInput.value = genPassword();
              passInput.type = "text";
              document.getElementById("vaultShowBtn").textContent = "Hide";
              flashEl(passInput);
            });
            document.getElementById("vaultSaveBtn").addEventListener("click", async (e) => {
              const site = document.getElementById("vaultSite").value;
              const user = document.getElementById("vaultUser").value;
              const pass = passInput.value;
              let r;
              try { r = await api.vaultAdd({ profileId: profId, site, user, pass }); } catch { r = { ok: false, error: "Could not save the login." }; }
              if (!r || !r.ok) { vMsg((r && r.error) || "Could not save the login."); return; }
              vMsg("");
              ["vaultSite", "vaultUser", "vaultPass"].forEach((id) => { document.getElementById(id).value = ""; });
              passInput.type = "password";
              document.getElementById("vaultShowBtn").textContent = "Show";
              flashButton(e.currentTarget, "Saved ✓", "Save login");
              renderVault();
            });
          }
        } else if (sec === "privacy") {
          drawerTitle.textContent = t("sPrivacy");
          wrap.innerHTML = `
            ${heroHtml('<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>', "Your privacy, your rules", "Dream blocks known trackers and keeps every profile's data separate. Nothing you do here is sent to us.")}
            <div class="stat-grid">
              <div class="stat"><b id="statBlocked">${state.blockedCount}</b><span>trackers blocked</span></div>
              <div class="stat"><b id="statHistory">${state.history.length}</b><span>history entries</span></div>
              <div class="stat"><b>${state.bookmarks.length}</b><span>bookmarks</span></div>
            </div>
            <div class="section-label">Protection</div>
            ${switchRowHtml("toggleTrackersBtn", "Prevent tracking", "Blocks ad and tracking servers such as DoubleClick, Google Analytics, Facebook Pixel, Taboola and Criteo.", state.blockTrackers)}
            ${switchRowHtml("toggleDntBtn", "Send Do Not Track", "Asks websites not to track you (Do Not Track and Global Privacy Control). Sites may choose to ignore it.", state.sendDnt)}
            ${switchRowHtml("togglePasskeyBtn", "Block passkey prompts", "Tells websites a built-in passkey isn't available, so the Windows Security 'Choose a passkey' window doesn't appear and sites ask for your password. Applies to pages you open after changing it.", state.blockPasskeys)}
            <div class="section-label">Search</div>
            <div class="setting-card-box">Searching with <strong>${escapeHtml(state.searchEngineName)}</strong> from the address bar and the start page.</div>
            <div class="setting-group"><button id="goSearchEngineBtn" class="secondary-btn" type="button">Change search engine…</button></div>
            <div class="section-label">Clear your data (this profile)</div>
            <div class="setting-group"><button id="clearHistoryBtn" class="secondary-btn" type="button">Clear browsing history</button></div>
            <div class="setting-group"><button id="clearCookiesBtn" class="secondary-btn" type="button">Clear cookies, site data and cache</button></div>
            <div class="setting-card-box" id="privacyMsg" hidden></div>
            <div class="setting-group">
              <button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);
          const privacyMsg = (t) => { const el = document.getElementById("privacyMsg"); el.hidden = false; el.textContent = t; };
          bindSwitch("toggleTrackersBtn", "blockTrackers", () => applySettings());
          bindSwitch("toggleDntBtn", "sendDnt", () => applySettings());
          bindSwitch("togglePasskeyBtn", "blockPasskeys", () => applySettings());
          document.getElementById("goSearchEngineBtn").addEventListener("click", () => {
            state.activeSettingsSection = "search-engine";
            renderSettingsDrawer(true);
          });
          document.getElementById("clearHistoryBtn").addEventListener("click", (e) => {
            state.history = [];
            saveStore();
            const stat = document.getElementById("statHistory");
            if (stat) stat.textContent = "0";
            flashButton(e.currentTarget, "History cleared ✓", "Clear browsing history");
          });
          document.getElementById("clearCookiesBtn").addEventListener("click", async (e) => {
            const btn = e.currentTarget;
            try {
              await api.clearBrowsingData();
              flashButton(btn, "Site data cleared ✓", "Clear cookies, site data and cache");
              privacyMsg("Cookies, site data and cache cleared. You may be signed out of some websites.");
            } catch { privacyMsg("Could not clear site data."); }
          });
        } else if (sec === "search-engine") {
          drawerTitle.textContent = t("sSearch");
          const presetOptions = SEARCH_PRESETS.map(
            (p) => `<option value="${escapeHtml(p.name)}" ${state.searchEngineName === p.name ? "selected" : ""}>${escapeHtml(p.name)}</option>`
          ).join("");
          wrap.innerHTML = `
            <div class="setting-card-box">Choose the search engine Dream uses when you search from the address bar or the start page.</div>
            <div class="setting-group">
              <label for="engineSelect">Search engine</label>
              <select id="engineSelect" class="setting-input">
                ${presetOptions}
                <option value="Custom" ${state.searchEngineName === "Custom" ? "selected" : ""}>Custom…</option>
              </select>
            </div>
            <div class="setting-group">
              <label for="engineUrlInput">Search link (type %s where the search words go)</label>
              <input id="engineUrlInput" class="setting-input" type="text" spellcheck="false" placeholder="https://example.com/search?q=%s" value="${escapeHtml(state.searchEngineUrl)}" />
            </div>
            <div class="setting-group">
              <button id="saveEngineBtn" class="action-btn" type="button">Use this search engine</button>
            </div>
            <div class="setting-card-box" id="engineMsg"></div>
            <div class="setting-group">
              <button id="backToSettingsBtn" class="secondary-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);
          const engineMsg = document.getElementById("engineMsg");
          const showEngineMsg = () => {
            engineMsg.innerHTML = `Currently using <strong>${escapeHtml(state.searchEngineName)}</strong><br/>${escapeHtml(state.searchEngineUrl)}`;
          };
          showEngineMsg();
          document.getElementById("engineSelect").addEventListener("change", (e) => {
            const input = document.getElementById("engineUrlInput");
            const preset = SEARCH_PRESETS.find((p) => p.name === e.target.value);
            if (preset) {
              state.searchEngineName = preset.name;
              state.searchEngineUrl = preset.url;
              input.value = preset.url;
              applySettings();
              saveStore();
              showEngineMsg();
            } else {
              input.focus();
              input.select();
              engineMsg.textContent = "Type your search link below, then press the button.";
            }
          });
          document.getElementById("saveEngineBtn").addEventListener("click", () => {
            let val = document.getElementById("engineUrlInput").value.trim();
            if (val && !/^https?:\/\//i.test(val) && /^[^\s/]+\.[a-z]{2,}/i.test(val)) val = "https://" + val;
            if (!isValidSearchTemplate(val)) {
              engineMsg.textContent = "Please type a link that starts with https:// and contains %s where the search words go, for example https://www.google.com/search?q=%s";
              return;
            }
            const preset = SEARCH_PRESETS.find((p) => p.url === val);
            state.searchEngineName = preset ? preset.name : "Custom";
            state.searchEngineUrl = val;
            document.getElementById("engineUrlInput").value = val;
            document.getElementById("engineSelect").value = state.searchEngineName;
            applySettings();
            saveStore();
            showEngineMsg();
          });
        } else if (sec === "appearance") {
          drawerTitle.textContent = t("sAppearance");
          wrap.innerHTML = `
            <div class="setting-card-box">Customize how Dream looks.</div>
            <div class="setting-group">
              <label for="themeSelect">Theme</label>
              <select id="themeSelect" class="setting-input">
                <option ${state.themeMode === "Dark" ? "selected" : ""}>Dark</option>
                <option ${state.themeMode === "Midnight" ? "selected" : ""}>Midnight</option>
                <option ${state.themeMode === "Light" ? "selected" : ""}>Light</option>
              </select>
            </div>
            <div class="setting-group">
              <button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);
          document.getElementById("themeSelect").addEventListener("change", (e) => {
            state.themeMode = e.target.value;
            applyTheme();
            applySettings();
            saveStore();
            statusLeft.textContent = "Theme set to " + state.themeMode;
          });
        } else if (sec === "default-browser") {
          drawerTitle.textContent = t("sDefault");
          wrap.innerHTML = `
            <div class="setting-card-box">
              Opens the system settings where you can choose your default browser (Windows only).
            </div>
            <div class="setting-group">
              <button id="setDefaultBtn" class="secondary-btn" type="button">
                Open Default Apps Settings
              </button>
            </div>
            <div class="setting-group">
              <button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);
          document.getElementById("setDefaultBtn").addEventListener("click", () => {
            api.openDefaultApps();
            statusLeft.textContent = "Opened system default apps settings";
          });
        } else if (sec === "import") {
          drawerTitle.textContent = t("sImport");
          wrap.innerHTML = `
            <div class="setting-card-box">Bring your bookmarks and browsing history from another browser. Passwords and cookies can't be imported, because other browsers lock them with encryption. Close the other browser first so its history can be read.</div>
            <div id="importList"><div class="setting-card-box">Looking for browsers…</div></div>
            <div class="setting-group">
              <button id="importFileBtn" class="secondary-btn" type="button">Import bookmarks from a file (.html)…</button>
            </div>
            <div class="setting-card-box" id="importResult" hidden></div>
            <div class="setting-group">
              <button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);

          const showResult = (html) => {
            const el = document.getElementById("importResult");
            if (el) {
              el.hidden = false;
              el.innerHTML = html;
            }
          };
          const setBusy = (busy) => {
            drawerList.querySelectorAll("#importList button, #importFileBtn").forEach((b) => { b.disabled = busy; });
          };
          const handleResult = (r) => {
            if (!r || r.canceled) return;
            if (r.error) {
              showResult(escapeHtml(r.error));
              return;
            }
            const { nb, nh } = mergeImported(r);
            const notes = (r.notes || []).map((n) => `<br/>${escapeHtml(n)}`).join("");
            showResult(`Imported <strong>${nb}</strong> bookmarks and <strong>${nh}</strong> history entries from ${escapeHtml(r.label || "file")}.${notes}`);
          };

          api.importDetect().then((list) => {
            const host = document.getElementById("importList");
            if (!host) return;
            host.innerHTML = "";
            if (!list.length) {
              host.innerHTML = '<div class="setting-card-box">No supported browsers found on this PC (Chrome, Edge, Brave, Opera, Vivaldi, Firefox). You can still import a bookmarks file below.</div>';
              return;
            }
            list.forEach((b) => {
              const group = document.createElement("div");
              group.className = "setting-group";
              const btn = document.createElement("button");
              btn.type = "button";
              btn.className = "secondary-btn";
              btn.textContent = "Import from " + b.label;
              btn.addEventListener("click", async () => {
                setBusy(true);
                showResult("Importing from " + escapeHtml(b.label) + "…");
                try {
                  handleResult(await api.importRun(b.id));
                } catch {
                  showResult("Import failed.");
                }
                setBusy(false);
              });
              group.appendChild(btn);
              host.appendChild(group);
            });
          }).catch(() => {
            const host = document.getElementById("importList");
            if (host) host.innerHTML = '<div class="setting-card-box">Could not look for other browsers.</div>';
          });

          document.getElementById("importFileBtn").addEventListener("click", async () => {
            setBusy(true);
            try {
              handleResult(await api.importFile());
            } catch {
              showResult("Import failed.");
            }
            setBusy(false);
          });
        } else if (sec === "start-home") {
          drawerTitle.textContent = t("sStart");
          wrap.innerHTML = `
            <div class="section-label" style="margin-top:2px">${escapeHtml(t("stTitle"))}</div>
            <div class="setting-card-box">${escapeHtml(t("stNote"))}</div>
            <div class="seg" id="startupSeg" role="group">
              <button class="seg-btn${state.startupMode === "fresh" ? " active" : ""}" data-mode="fresh" type="button">${escapeHtml(t("stFresh"))}</button>
              <button class="seg-btn${state.startupMode === "restore" ? " active" : ""}" data-mode="restore" type="button">${escapeHtml(t("stRestore"))}</button>
            </div>
            <div class="setting-group"><button id="closeAllTabsBtn" class="secondary-btn" type="button">${escapeHtml(t("stCloseAll"))}</button></div>
            <div class="setting-group">
              <label for="homepageSettingInput">Homepage & New Tab URL</label>
              <input id="homepageSettingInput" class="setting-input" type="text" value="${escapeHtml(state.homepage)}" />
            </div>
            <div class="setting-group">
              <button id="saveHomepageBtn" class="action-btn" type="button">Save Homepage</button>
            </div>
            <div class="setting-group">
              <button id="backToSettingsBtn" class="secondary-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);
          document.getElementById("startupSeg").addEventListener("click", (e) => {
            const btn = e.target.closest("[data-mode]");
            if (!btn) return;
            state.startupMode = btn.getAttribute("data-mode");
            document.querySelectorAll("#startupSeg .seg-btn").forEach((x) => x.classList.toggle("active", x === btn));
            btn.classList.remove("pop");
            void btn.offsetWidth;
            btn.classList.add("pop");
            flushStore(); // saves the current tabs right away when "continue where I left off" is chosen
          });
          document.getElementById("closeAllTabsBtn").addEventListener("click", async (e) => {
            await startFresh();
            flashButton(e.currentTarget, t("stDone"), t("stCloseAll"));
          });
          document.getElementById("saveHomepageBtn").addEventListener("click", () => {
            const val = document.getElementById("homepageSettingInput").value.trim();
            if (val) {
              state.homepage = normalizeUrl(val);
              saveStore();
              statusLeft.textContent = "Homepage set to " + state.homepage;
            }
          });
        } else if (sec === "languages") {
          drawerTitle.textContent = t("sLanguages");
          wrap.innerHTML = `
            ${heroHtml('<path d="M5 8l6 6"/><path d="M4 14l6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="M22 22l-5-10-5 10"/><path d="M14 18h6"/>', t("lHeroT"), t("lHeroP"))}
            <div class="section-label">${escapeHtml(t("lChoose"))}</div>
            ${LANG_LIST.map(([value, native, code, badge]) => `
              <button class="lang-card${state.language === value ? " selected" : ""}" data-lang="${escapeHtml(value)}" type="button">
                <span class="lang-code">${badge}</span>
                <span class="lang-text"><span class="lang-name">${escapeHtml(native)}</span><div class="lang-sub">${escapeHtml(code)}</div></span>
                <svg class="lang-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
              </button>`).join("")}
            <div class="section-label">${escapeHtml(t("lWeb"))}</div>
            <div class="setting-card-box">${escapeHtml(t("lWebP"))}</div>
            <div class="setting-group"><button id="reloadTabsBtn" class="secondary-btn" type="button">${escapeHtml(t("lReload"))}</button></div>
            <div class="setting-group">
              <button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);
          wrap.querySelectorAll(".lang-card").forEach((card) => {
            card.addEventListener("click", () => {
              const value = card.getAttribute("data-lang");
              if (value === state.language) { card.classList.remove("pop"); void card.offsetWidth; card.classList.add("pop"); return; }
              state.language = value;
              applySettings();
              saveStore();
              applyLanguageUI();
              syncProfileUI();
              renderSettingsDrawer(false);
              const picked = drawerList.querySelector(`.lang-card[data-lang="${CSS.escape(value)}"]`);
              if (picked) picked.classList.add("pop");
            });
          });
          document.getElementById("reloadTabsBtn").addEventListener("click", (e) => {
            state.tabs.forEach((tb) => api.reload(tb.id));
            flashButton(e.currentTarget, t("lReloaded"), t("lReload"));
          });
        } else if (sec === "accessibility") {
          drawerTitle.textContent = t("sAccess");
          const zooms = [75, 90, 100, 110, 125, 150, 175, 200];
          wrap.innerHTML = `
            ${heroHtml('<circle cx="12" cy="4.5" r="1.6"/><path d="M5 8.5h14"/><path d="M12 8.5v5.5l-3.5 6"/><path d="M12 14l3.5 6"/>', "Browse comfortably", "Make web pages easier to read and Dream easier to use. These options are saved per profile.")}
            <div class="section-label">Web pages</div>
            <div class="setting-group">
              <label for="zoomSelect">Default page zoom</label>
              <select id="zoomSelect" class="setting-input">
                ${zooms.map((z) => `<option value="${z}" ${state.pageZoom === z ? "selected" : ""}>${z}%${z === 100 ? " (normal)" : ""}</option>`).join("")}
              </select>
            </div>
            <div class="setting-card-box">Applies to every open tab. You can still zoom a single page with Ctrl +, Ctrl − and Ctrl 0.</div>
            <div class="section-label">Display</div>
            ${switchRowHtml("toggleContrastBtn", "High contrast", "Brighter text and stronger outlines in Dream's own menus and panels.", state.highContrast)}
            ${switchRowHtml("toggleMotionBtn", "Reduce motion", "Turns off slide and fade animations in Dream.", state.reduceMotion)}
            ${switchRowHtml("toggleFocusBtn", "Show focus outlines", "Highlights the control you are on when you navigate with the keyboard.", state.focusOutlines)}
            <div class="section-label">Keyboard navigation</div>
            ${kbdRowsHtml([["Address bar", ["Ctrl", "L"]], ["Address bar (alt.)", ["F6"]], ["Next tab", ["Ctrl", "Tab"]], ["Zoom in / out / reset", ["Ctrl", "+ − 0"]], ["Close panel or menu", ["Esc"]]])}
            <div class="setting-group" style="margin-top:12px">
              <button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);
          document.getElementById("zoomSelect").addEventListener("change", (e) => {
            state.pageZoom = Number(e.target.value) || 100;
            applySettings();
            saveStore();
            flashEl(e.target);
          });
          bindSwitch("toggleContrastBtn", "highContrast", applyAccessibility);
          bindSwitch("toggleMotionBtn", "reduceMotion", applyAccessibility);
          bindSwitch("toggleFocusBtn", "focusOutlines", applyAccessibility);
        } else if (sec === "system-performance") {
          drawerTitle.textContent = t("sSystem");
          const modes = [["off", "pOff"], ["low", "pLow"], ["on", "pOn"]];
          wrap.innerHTML = `
            ${heroHtml('<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>', t("pHeroT"), t("pHeroP"))}
            <div class="stat-grid">
              <div class="stat"><b id="perfTabs">…</b><span>${escapeHtml(t("pTabs"))}</span></div>
              <div class="stat"><b id="perfBattery">…</b><span>${escapeHtml(t("pBattery"))}</span></div>
              <div class="stat"><b id="perfUptime">…</b><span>${escapeHtml(t("pRunning"))}</span></div>
            </div>
            <div class="section-label">${escapeHtml(t("pEnergy"))}</div>
            <div class="setting-card-box">${escapeHtml(t("pEnergyP"))}</div>
            <div class="seg" id="energySeg" role="group">
              ${modes.map(([v, k]) => `<button class="seg-btn${state.energyMode === v ? " active" : ""}" data-mode="${v}" type="button">${escapeHtml(t(k))}</button>`).join("")}
            </div>
            <div class="energy-status"><span class="energy-dot" id="energyDot"></span><span id="energyText"></span></div>
            <div class="section-label">${escapeHtml(t("pManage"))}</div>
            <div id="perfTabList"></div>
            <div class="section-label">${escapeHtml(t("yPerf"))}</div>
            ${switchRowHtml("toggleAccelBtn", t("yAccel"), t("yAccelD"), state.hardwareAccel)}
            <div class="setting-card-box" id="accelRestart" hidden>${escapeHtml(t("yRestartMsg"))}</div>
            <div class="setting-group" id="accelRestartBtnWrap" hidden><button id="restartBtn" class="action-btn" type="button">${escapeHtml(t("yRestart"))}</button></div>
            <div class="setting-group"><button id="clearCacheBtn" class="secondary-btn" type="button">${escapeHtml(t("yCache"))}</button></div>
            <div class="setting-group" style="margin-top:12px">
              <button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);

          const fmtTime = (ms) => {
            const sec = Math.floor(ms / 1000), h = Math.floor(sec / 3600), mi = Math.floor((sec % 3600) / 60);
            return h ? `${h} h ${mi} min` : mi ? `${mi} min` : `${sec} s`;
          };
          const updateEnergyStatus = () => {
            const active = energyActive();
            document.getElementById("energyDot").classList.toggle("on", active);
            document.getElementById("energyText").textContent = active ? t("pActive") : state.energyMode === "low" ? t("pIdleLow") : t("pIdleOff");
          };
          const refreshPerf = () => {
            if (!document.getElementById("perfTabs")) { clearInterval(window.__dreamSysTimer); return; }
            document.getElementById("perfTabs").textContent = state.tabs.length;
            document.getElementById("perfUptime").textContent = fmtTime(Date.now() - APP_START);
            let b = "—";
            if (battery) b = battery.charging && battery.level >= 1 ? t("pPlugged") : Math.round(battery.level * 100) + "%" + (battery.charging ? " ⚡" : "");
            document.getElementById("perfBattery").textContent = b;
            document.getElementById("perfBattery").title = battery ? (battery.charging ? t("pCharging") : t("pOnBattery")) : "";
            updateEnergyStatus();
            document.getElementById("perfTabList").innerHTML = state.tabs.map((tb) => {
              let host = tb.url || "";
              try { host = new URL(tb.url).hostname || tb.url; } catch { /* keep raw */ }
              return `<div class="tab-row" data-id="${tb.id}">
                <div class="profile-text"><div class="vault-site">${escapeHtml(tb.title || host || "New Tab")}</div><div class="sub">${escapeHtml(host)}${tb.id === state.activeTabId ? " · " + escapeHtml(t("pActiveTab")) : ""}</div></div>
                ${state.tabs.length > 1 ? `<button class="profile-mini danger" data-close="${tb.id}" type="button">${escapeHtml(t("yClose"))}</button>` : ""}
              </div>`;
            }).join("");
          };
          document.getElementById("perfTabList").addEventListener("click", (e) => {
            const btn = e.target.closest("[data-close]");
            if (!btn) return;
            const id = Number(btn.getAttribute("data-close"));
            const next = state.tabs.find((x) => x.id !== id);
            if (state.tabs.length > 1 && next) {
              api.closeTab(id, id === state.activeTabId ? next.id : state.activeTabId);
              setTimeout(refreshPerf, 250);
            }
          });
          clearInterval(window.__dreamSysTimer);
          refreshPerf();
          window.__dreamSysTimer = setInterval(refreshPerf, 2000);

          document.getElementById("energySeg").addEventListener("click", (e) => {
            const btn = e.target.closest("[data-mode]");
            if (!btn) return;
            state.energyMode = btn.getAttribute("data-mode");
            document.querySelectorAll("#energySeg .seg-btn").forEach((x) => x.classList.toggle("active", x === btn));
            btn.classList.remove("pop");
            void btn.offsetWidth;
            btn.classList.add("pop");
            refreshEnergy();
            updateEnergyStatus();
            saveStore();
          });

          bindSwitch("toggleAccelBtn", "hardwareAccel", () => {
            document.getElementById("accelRestart").hidden = false;
            document.getElementById("accelRestartBtnWrap").hidden = false;
          });
          document.getElementById("restartBtn").addEventListener("click", () => { flushStore(); setTimeout(() => api.relaunch(), 150); });
          document.getElementById("clearCacheBtn").addEventListener("click", async (e) => {
            try { await api.clearCache(); } catch { /* ignore */ }
            flashButton(e.currentTarget, t("yCacheDone"), t("yCache"));
          });
        } else if (sec === "reset") {
          drawerTitle.textContent = t("sReset");
          wrap.innerHTML = `
            <div class="setting-card-box">Restore homepage, language, search engine, theme and toggle preferences back to their defaults.</div>
            <div class="setting-group">
              <button id="confirmResetBtn" class="secondary-btn" type="button">Reset Settings to Default</button>
            </div>
            <div class="setting-group">
              <button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);
          document.getElementById("confirmResetBtn").addEventListener("click", () => {
            state.homepage = HOME_URL;
            state.language = "English (United States)";
            state.defaultBrowser = false;
            state.themeMode = "Dark";
            state.savePasswords = true;
            state.blockTrackers = true;
            state.hardwareAccel = true;
            state.searchEngineName = "DuckDuckGo";
            state.searchEngineUrl = DEFAULT_SEARCH_URL;
            state.sendDnt = false;
            state.pageZoom = 100;
            state.reduceMotion = false;
            state.highContrast = false;
            state.focusOutlines = false;
            state.energyMode = "off";
            state.blockPasskeys = true;
            state.startupMode = "fresh";
            applyTheme();
            applySettings();
            saveStore();
            statusLeft.textContent = "Settings reset to defaults";
            renderSettingsDrawer(false);
          });
        } else if (sec === "extensions") {
          drawerTitle.textContent = t("sExt");
          buildExtensionsPanel(wrap);
          const backDiv = document.createElement("div");
          backDiv.className = "setting-group";
          backDiv.style.marginTop = "10px";
          backDiv.innerHTML = `<button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>`;
          wrap.appendChild(backDiv);
          drawerList.appendChild(wrap);
        } else if (sec === "about") {
          drawerTitle.textContent = t("sAbout");
          const v = api.info.versions;
          const osName = { win32: "Windows", darwin: "macOS" }[api.info.platform] || "Linux";
          wrap.innerHTML = `
            <div class="about-hero">
              ${DREAM_LOGO_SVG}
              <div class="about-name">${escapeHtml(APP_FULL_NAME)}</div>
              <div class="about-tag">${escapeHtml(APP_TAGLINE)}</div>
              <div class="about-version">Version ${escapeHtml(APP_VERSION)}</div>
            </div>
            ${updateBlockHtml()}
            <div class="about-card" style="margin-top:12px">
              <div class="about-row"><span>Browser</span><span>${escapeHtml(APP_FULL_NAME)} ${escapeHtml(APP_VERSION)}</span></div>
              <div class="about-row"><span>Engine</span><span>Chromium ${escapeHtml(v.chrome)}</span></div>
              <div class="about-row"><span>Framework</span><span>Electron ${escapeHtml(v.electron)}</span></div>
              <div class="about-row"><span>JavaScript</span><span>V8 ${escapeHtml(v.v8)}</span></div>
              <div class="about-row"><span>Node.js</span><span>${escapeHtml(v.node)}</span></div>
              <div class="about-row"><span>System</span><span>${escapeHtml(osName)} (${escapeHtml(api.info.arch)})</span></div>
            </div>
            <div class="about-foot">Made with moonlight and curiosity.<br/>© 2026 Dream Browser Corp</div>
            <div class="setting-group">
              <button id="copyAboutBtn" class="secondary-btn" type="button">Copy version details</button>
            </div>
            <div class="setting-group">
              <button id="backToSettingsBtn" class="action-btn" type="button">← ${t("backSettings")}</button>
            </div>
          `;
          drawerList.appendChild(wrap);
          document.getElementById("copyAboutBtn").addEventListener("click", async (e) => {
            const btn = e.currentTarget;
            const text = [
              `${APP_FULL_NAME} ${APP_VERSION}`,
              `Chromium ${v.chrome}`,
              `Electron ${v.electron}`,
              `V8 ${v.v8}`,
              `Node.js ${v.node}`,
              `${osName} (${api.info.arch})`
            ].join("\n");
            try {
              await navigator.clipboard.writeText(text);
              btn.textContent = "Copied ✓";
            } catch {
              btn.textContent = "Couldn't copy";
            }
            setTimeout(() => { if (btn.isConnected) btn.textContent = "Copy version details"; }, 1600);
          });
        }

        const backBtnEl = document.getElementById("backToSettingsBtn");
        if (backBtnEl) {
          backBtnEl.addEventListener("click", () => {
            state.activeSettingsSection = null;
            renderSettingsDrawer(true);
          });
        }
        return;
      }

      drawerTitle.textContent = t("dSettings");
      const items = [
        {
          id: "passwords",
          label: t("sPasswords"),
          icon: `<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>`
        },
        {
          id: "privacy",
          label: t("sPrivacy"),
          icon: `<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>`
        },
        {
          id: "search-engine",
          label: t("sSearch"),
          icon: `<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>`
        },
        {
          id: "appearance",
          label: t("sAppearance"),
          icon: `<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>`
        },
        {
          id: "default-browser",
          label: t("sDefault"),
          icon: `<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/>`
        },
        {
          id: "import",
          label: t("sImport"),
          icon: `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>`
        },
        {
          id: "start-home",
          label: t("sStart"),
          icon: `<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>`
        },
        {
          id: "languages",
          label: t("sLanguages"),
          icon: `<path d="M5 8l6 6"/><path d="M4 14l6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="M22 22l-5-10-5 10"/><path d="M14 18h6"/>`
        },
        {
          id: "accessibility",
          label: t("sAccess"),
          icon: `<circle cx="12" cy="4" r="1.5"/><path d="M5 8h14"/><path d="M12 8v6l-3.5 6"/><path d="M12 14l3.5 6"/>`
        },
        {
          id: "system-performance",
          label: t("sSystem"),
          icon: `<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>`
        },
        {
          id: "reset",
          label: t("sReset"),
          icon: `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>`
        },
        {
          id: "sep"
        },
        {
          id: "extensions",
          label: t("sExt"),
          external: true,
          icon: `<path d="M14.5 2a2.5 2.5 0 0 1 2.5 2.5V6h2a2 2 0 0 1 2 2v3h-1.5a2.5 2.5 0 0 0 0 5H21v3a2 2 0 0 1-2 2h-3v-1.5a2.5 2.5 0 0 0-5 0V21H8a2 2 0 0 1-2-2v-3H4.5a2.5 2.5 0 0 1 0-5H6V8a2 2 0 0 1 2-2h4V4.5A2.5 2.5 0 0 1 14.5 2z"/>`
        },
        {
          id: "about",
          label: t("sAbout"),
          icon: `<circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>`
        }
      ];

      items.forEach((item) => {
        if (item.id === "sep") {
          const sep = document.createElement("div");
          sep.className = "settings-sep";
          drawerList.appendChild(sep);
          return;
        }
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "settings-nav-row";
        const rightIcon = item.external
          ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`
          : "";
        btn.innerHTML = `
          <span class="settings-nav-left">
            <svg viewBox="0 0 24 24">${item.icon}</svg>
            <span>${escapeHtml(item.label)}</span>
          </span>
          <span class="settings-nav-right">${rightIcon}</span>
        `;
        btn.addEventListener("click", () => {
          state.activeSettingsSection = item.id;
          renderSettingsDrawer(true);
        });
        drawerList.appendChild(btn);
      });
    }



/* ------------------------------------------------------------------ */
/* Extensions manager                                                  */
/* ------------------------------------------------------------------ */
const POPULAR_EXTENSIONS = [
  { id: "eimadpbcbfnmbkopoojfekhnkhdbieeh", name: "Dark Reader", sub: "Dark mode for every website" },
  { id: "mnjggcdmjocbbbhaepdhchncahnbgone", name: "SponsorBlock", sub: "Skip sponsored segments in YouTube videos" },
  { id: "gebbhagfogifgggkldgodflihgfeacdm", name: "Return YouTube Dislike", sub: "Brings dislike counts back to YouTube" }
];

function buildExtensionsPanel(container) {
  const prof = activeProfile();
  const guest = !!(prof && prof.guest);
  container.innerHTML = `
    ${heroHtml('<path d="M10 4a2 2 0 1 1 4 0v1.5h3.5A1.5 1.5 0 0 1 19 7v3.5h-1.5a2 2 0 1 0 0 4H19V18a1.5 1.5 0 0 1-1.5 1.5H14V18a2 2 0 1 0-4 0v1.5H6.5A1.5 1.5 0 0 1 5 18v-3.5h1.5a2 2 0 1 0 0-4H5V7a1.5 1.5 0 0 1 1.5-1.5H10V4z"/>', "Extensions", "Add real Chrome extensions to this profile. Dream runs the common kinds; extensions that need advanced browser features may not work.")}
    ${guest ? '<div class="setting-card-box">Guest sessions can\'t use extensions. Switch to a profile to add them.</div>' : `
    <div class="section-label">Chrome Web Store</div>
    <div class="setting-group"><button class="action-btn" data-ext="storeBtn" type="button">Browse the Chrome Web Store</button></div>
    <div class="setting-card-box">Open any extension's page in the store and press the purple <strong>Add to Dream</strong> button in the corner.</div>
    <div class="section-label">Or add one by link or ID</div>
    <div class="setting-group vault-pass-row">
      <input class="setting-input" data-ext="idInput" type="text" placeholder="Extension link or ID" autocomplete="off" spellcheck="false" />
      <button class="profile-mini" data-ext="installBtn" type="button">Install</button>
    </div>
    <div class="setting-group"><button class="secondary-btn" data-ext="folderBtn" type="button">Load an unpacked extension folder…</button></div>
    <div class="setting-card-box" data-ext="msg" hidden></div>
    <div class="section-label">Popular</div>
    <div data-ext="popular"></div>`}
    <div class="section-label">Installed</div>
    <div data-ext="list"><div class="setting-card-box">Loading…</div></div>
    <div class="setting-card-box">After installing or enabling an extension, reload your open pages so it can run on them.</div>
  `;
  const q = (n) => container.querySelector(`[data-ext="${n}"]`);
  const msg = (text) => { const el = q("msg"); if (!el) return; el.hidden = !text; el.textContent = text || ""; };

  const refresh = async () => {
    let items = [];
    try { items = await api.extList(); } catch { items = []; }
    const host = q("list");
    if (!host) return;
    host.innerHTML = "";
    if (!items.length) host.innerHTML = '<div class="setting-card-box">No extensions installed yet.</div>';
    items.forEach((it) => {
      const row = document.createElement("div");
      row.className = "drawer-item vault-item";
      row.style.cursor = "default";
      const avatar = it.icon
        ? `<img src="${escapeHtml(it.icon)}" alt="" style="width:32px;height:32px;border-radius:8px;object-fit:cover;flex-shrink:0" />`
        : `<span class="account-avatar big" style="background:linear-gradient(135deg,#7c5cff,#4f8cff)">${escapeHtml(it.name.charAt(0).toUpperCase())}</span>`;
      row.innerHTML = `
        ${avatar}
        <div class="profile-text">
          <div class="vault-site">${escapeHtml(it.name)} <span class="profile-badge">${escapeHtml(it.version)}</span></div>
          <div class="sub" style="white-space:normal">${escapeHtml(it.description || (it.enabled ? (it.running ? "Running" : "Starts with the next page") : "Turned off"))}</div>
        </div>
        <div class="vault-btns">
          <button class="profile-mini" data-act="toggle" type="button">${it.enabled ? "Turn off" : "Turn on"}</button>
          ${it.enabled && it.running && it.hasOptions ? '<button class="profile-mini" data-act="options" type="button">Options</button>' : ""}
          ${it.enabled && it.running && it.hasPopup ? '<button class="profile-mini" data-act="popup" type="button">Open</button>' : ""}
          <button class="profile-mini danger" data-act="remove" type="button">Remove</button>
        </div>`;
      row.querySelectorAll("[data-act]").forEach((btn) => btn.addEventListener("click", async () => {
        const act = btn.getAttribute("data-act");
        if (act === "toggle") { await api.extToggle(it.uid, !it.enabled); refresh(); }
        else if (act === "options") api.extOpen(it.uid, "options");
        else if (act === "popup") api.extOpen(it.uid, "popup");
        else if (act === "remove") {
          if (btn.dataset.sure !== "1") {
            btn.dataset.sure = "1";
            btn.textContent = "Confirm?";
            btn.classList.add("confirm");
            setTimeout(() => { if (btn.isConnected) { btn.dataset.sure = ""; btn.textContent = "Remove"; btn.classList.remove("confirm"); } }, 3000);
            return;
          }
          row.classList.add("removing");
          await api.extRemove(it.uid);
          setTimeout(refresh, 220);
        }
      }));
      host.appendChild(row);
    });
    const pop = q("popular");
    if (pop) {
      pop.innerHTML = "";
      POPULAR_EXTENSIONS.forEach((p) => {
        const have = items.some((x) => x.storeId === p.id);
        const row = document.createElement("div");
        row.className = "drawer-item vault-item";
        row.style.cursor = "default";
        row.innerHTML = `
          <span class="account-avatar big" style="background:linear-gradient(135deg,#7c5cff,#4f8cff)">${escapeHtml(p.name.charAt(0))}</span>
          <div class="profile-text"><div class="vault-site">${escapeHtml(p.name)}</div><div class="sub" style="white-space:normal">${escapeHtml(p.sub)}</div></div>
          <div class="vault-btns"><button class="profile-mini" data-id="${p.id}" type="button" ${have ? "disabled" : ""}>${have ? "Installed" : "Install"}</button></div>`;
        const btn = row.querySelector("button");
        if (!have) btn.addEventListener("click", () => install(p.id, btn));
        pop.appendChild(row);
      });
    }
  };

  const install = async (text, btn) => {
    msg("");
    const original = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "Installing…"; }
    let res;
    try { res = await api.extInstallStore(text); } catch { res = { ok: false, error: "Installation failed." }; }
    if (btn) { btn.disabled = false; btn.textContent = original; }
    if (!res || !res.ok) { msg((res && res.error) || "Installation failed."); return; }
    const input = q("idInput");
    if (input) input.value = "";
    msg("Installed. Reload your open pages to start using it.");
    refresh();
  };

  if (!guest) {
    q("storeBtn").addEventListener("click", () => createTab("https://chromewebstore.google.com/"));
    q("installBtn").addEventListener("click", (e) => install(q("idInput").value, e.currentTarget));
    q("idInput").addEventListener("keydown", (e) => { if (e.key === "Enter") install(e.currentTarget.value, q("installBtn")); });
    q("folderBtn").addEventListener("click", async () => {
      msg("");
      let res;
      try { res = await api.extInstallFolder(); } catch { res = { ok: false, error: "Could not load that folder." }; }
      if (res && res.canceled) return;
      if (!res || !res.ok) { msg((res && res.error) || "Could not load that folder."); return; }
      msg("Loaded. Reload your open pages to start using it.");
      refresh();
    });
  }
  refresh();
}

function renderDrawer(animate = false) {
  syncToolButtons();
  if (!state.activeDrawer) {
    drawer.classList.remove("open");
    return;
  }

  drawer.classList.add("open");
  drawerList.innerHTML = "";
  if (animate) triggerDrawerContentAnimation();

  const emptyNote = (text) => {
    const div = document.createElement("div");
    div.className = "setting-card-box";
    div.textContent = text;
    drawerList.appendChild(div);
  };

  if (state.activeDrawer === "history") {
    drawerTitle.textContent = t("dHistory");
    if (!state.history.length) emptyNote("No browsing history yet.");
    state.history.slice(0, 200).forEach((item) => {
      const div = document.createElement("div");
      div.className = "drawer-item";
      div.innerHTML = `<div>${escapeHtml(item.title)}</div><div class="sub">${escapeHtml(item.url)} · ${escapeHtml(new Date(item.ts).toLocaleString())}</div>`;
      div.addEventListener("click", () => navigateActiveTab(item.url));
      drawerList.appendChild(div);
    });
  } else if (state.activeDrawer === "bookmarks") {
    drawerTitle.textContent = t("dBookmarks");
    if (!state.bookmarks.length) emptyNote("No bookmarks yet. Press Ctrl+D to bookmark the current page.");
    state.bookmarks.forEach((bm, index) => {
      const div = document.createElement("div");
      div.className = "drawer-item";
      div.innerHTML = `<div>${escapeHtml(bm.title)}</div><div class="sub">${escapeHtml(bm.url)}</div><button class="bm-remove" title="Remove bookmark" type="button">✕</button>`;
      div.addEventListener("click", () => navigateActiveTab(bm.url));
      div.querySelector(".bm-remove").addEventListener("click", (e) => {
        e.stopPropagation();
        state.bookmarks.splice(index, 1);
        saveStore();
        renderToolbar(false);
        renderDrawer(false);
      });
      drawerList.appendChild(div);
    });
  } else if (state.activeDrawer === "downloads") {
    drawerTitle.textContent = t("dDownloads");
    if (!state.downloads.length) emptyNote("No downloads yet.");
    state.downloads.forEach((dl) => {
      const div = document.createElement("div");
      div.className = "drawer-item";
      const size = dl.status === "progressing" ? fmtBytes(dl.total) : fmtBytes(dl.total || dl.received);
      div.innerHTML = `<div>${escapeHtml(dl.name)}</div><div class="sub">${escapeHtml(size)} · ${escapeHtml(downloadStatusLabel(dl))}</div>`;
      if (dl.status === "completed") {
        div.title = "Show in folder";
        div.addEventListener("click", () => api.showInFolder(dl.path));
      }
      drawerList.appendChild(div);
    });
  } else if (state.activeDrawer === "tabs") {
    drawerTitle.textContent = t("dTabs");
    state.tabs.forEach((t) => {
      const div = document.createElement("div");
      div.className = "drawer-item";
      div.innerHTML = `<div>${escapeHtml(tabLabel(t))}</div><div class="sub">${escapeHtml(t.url)}</div>`;
      div.addEventListener("click", () => activateTab(t.id));
      drawerList.appendChild(div);
    });
  } else if (state.activeDrawer === "profiles") {
    drawerTitle.textContent = t("dProfiles");
    emptyNote("Each profile keeps its own history, bookmarks, downloads, settings, start-page sites and website logins.");
    const realCount = state.profiles.filter((p) => !p.guest).length;
    state.profiles.forEach((prof) => {
      const isCurrent = prof.id === state.activeProfileId;
      const editing = state.editingProfileId === prof.id;
      const confirming = state.confirmDeleteId === prof.id;
      const sub = prof.account ? prof.account.email : prof.guest ? "Temporary - erased when you leave" : "Not signed in";
      const canDelete = prof.guest || realCount > 1;
      const row = document.createElement("div");
      row.className = "drawer-item profile-row" + (isCurrent ? " current" : "");
      row.innerHTML = `
        ${profileAvatarHtml(prof)}
        <div class="profile-text">
          ${editing
            ? `<input class="setting-input profile-rename" maxlength="30" value="${escapeHtml(prof.name)}" />`
            : `<div class="profile-name">${escapeHtml(prof.name)}${isCurrent ? '<span class="profile-badge">Active</span>' : ""}</div>`}
          <div class="sub">${escapeHtml(sub)}</div>
        </div>
        <div class="profile-actions">
          ${editing
            ? '<button class="profile-mini" data-act="save" type="button">Save</button>'
            : (prof.guest ? "" : '<button class="profile-mini" data-act="rename" type="button">Rename</button>') +
              (canDelete ? `<button class="profile-mini ${confirming ? "confirm" : "danger"}" data-act="delete" type="button">${confirming ? "Confirm?" : "Delete"}</button>` : "")}
        </div>`;
      row.addEventListener("click", () => {
        if (!editing) switchProfile(prof.id);
      });
      row.querySelectorAll("button, input").forEach((el) => el.addEventListener("click", (e) => e.stopPropagation()));
      const input = row.querySelector(".profile-rename");
      if (input) {
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter") renameProfile(prof.id, input.value);
          if (e.key === "Escape") { e.stopPropagation(); state.editingProfileId = null; renderDrawer(false); }
        });
        setTimeout(() => { input.focus(); input.select(); }, 0);
      }
      row.querySelectorAll("[data-act]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.getAttribute("data-act");
          if (act === "rename") { state.editingProfileId = prof.id; state.confirmDeleteId = null; renderDrawer(false); }
          else if (act === "save") renameProfile(prof.id, input ? input.value : prof.name);
          else if (act === "delete") {
            if (state.confirmDeleteId === prof.id) deleteProfile(prof.id);
            else { state.confirmDeleteId = prof.id; renderDrawer(false); }
          }
        });
      });
      drawerList.appendChild(row);
    });

    const addWrap = document.createElement("div");
    addWrap.innerHTML = `
      <div class="setting-group" style="margin-top:12px">
        <label for="newProfileName">New profile</label>
        <input id="newProfileName" class="setting-input" type="text" maxlength="30" placeholder="Profile name (e.g. Work)" autocomplete="off" />
      </div>
      <div class="setting-group"><button id="addProfileBtn" class="action-btn" type="button">Create and switch</button></div>
      <div class="setting-group"><button id="guestProfileBtn" class="secondary-btn" type="button">Browse as guest</button></div>`;
    drawerList.appendChild(addWrap);
    const nameInput = document.getElementById("newProfileName");
    const create = () => { const v = nameInput.value; nameInput.value = ""; createProfile(v); };
    document.getElementById("addProfileBtn").addEventListener("click", create);
    nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") create(); });
    document.getElementById("guestProfileBtn").addEventListener("click", startGuest);
  } else if (state.activeDrawer === "extensions") {
    drawerTitle.textContent = t("sExt");
    const extWrap = document.createElement("div");
    drawerList.appendChild(extWrap);
    buildExtensionsPanel(extWrap);
  } else if (state.activeDrawer === "tools") {
    drawerTitle.textContent = t("dTools");
    const tools = [
      {
        name: "Developer Console",
        sub: "Open DevTools for this tab (F12)",
        run: () => {
          const t = getActiveTab();
          if (t) api.openDevTools(t.id);
        }
      },
      {
        name: "Task Manager",
        sub: "Not available yet",
        run: () => { statusLeft.textContent = "Task Manager is not implemented yet"; }
      },
      {
        name: "Save Page As...",
        sub: "Save the current page as an HTML file",
        run: async () => {
          const t = getActiveTab();
          if (!t) return;
          const ok = await api.savePage(t.id);
          statusLeft.textContent = ok ? "Page saved" : "Save cancelled";
        }
      },
      {
        name: "Clear Browsing Data",
        sub: "Clears history, cookies, site data and cache",
        run: async () => {
          state.history = [];
          await api.clearBrowsingData();
          saveStore();
          statusLeft.textContent = "Browsing data cleared";
        }
      }
    ];
    tools.forEach((tool) => {
      const div = document.createElement("div");
      div.className = "drawer-item";
      div.innerHTML = `<div>${escapeHtml(tool.name)}</div><div class="sub">${escapeHtml(tool.sub)}</div>`;
      div.addEventListener("click", tool.run);
      drawerList.appendChild(div);
    });
  } else if (state.activeDrawer === "help") {
    drawerTitle.textContent = t("dHelp");
    const v = api.info.versions;
    const osName = { win32: "Windows", darwin: "macOS" }[api.info.platform] || "Linux";
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="about-hero">
        ${DREAM_LOGO_SVG}
        <div class="about-name">${escapeHtml(APP_FULL_NAME)}</div>
        <div class="about-tag">${escapeHtml(APP_TAGLINE)}</div>
        <div class="about-version">Version ${escapeHtml(APP_VERSION)}</div>
      </div>
      <div class="section-label">Getting started</div>
      <div class="tip-card"><span class="tip-num">1</span><div><b>Go anywhere</b><span>Type a web address or a search in the address bar. Dream searches with ${escapeHtml(state.searchEngineName)}.</span></div></div>
      <div class="tip-card"><span class="tip-num">2</span><div><b>Save what you love</b><span>Press the star or Ctrl+D to bookmark a page. Find bookmarks and history in the toolbar.</span></div></div>
      <div class="tip-card"><span class="tip-num">3</span><div><b>Make the start page yours</b><span>Open a new tab and use the + Add site tile. Hover a tile and press × to remove it.</span></div></div>
      <div class="tip-card"><span class="tip-num">4</span><div><b>Keep life separate</b><span>Open the account button, then Profiles, to create profiles with their own history, bookmarks, settings and logins.</span></div></div>
      ${updateBlockHtml()}
      <div class="section-label">Quick actions</div>
      <div class="quick-actions">
        <button id="helpNewTabBtn" class="secondary-btn" type="button">New tab</button>
        <button id="helpSettingsBtn" class="secondary-btn" type="button">Settings</button>
        <button id="helpProfilesBtn" class="secondary-btn" type="button">Profiles</button>
        <button id="helpCopyBtn" class="secondary-btn" type="button">Copy version info</button>
      </div>
      <div class="section-label">Keyboard shortcuts</div>
      ${kbdRowsHtml(SHORTCUTS)}
      <div class="section-label">About this build</div>
      <div class="about-card">
        <div class="about-row"><span>Browser</span><span>${escapeHtml(APP_FULL_NAME)} ${escapeHtml(APP_VERSION)}</span></div>
        <div class="about-row"><span>Engine</span><span>Chromium ${escapeHtml(v.chrome)}</span></div>
        <div class="about-row"><span>Framework</span><span>Electron ${escapeHtml(v.electron)}</span></div>
        <div class="about-row"><span>JavaScript</span><span>V8 ${escapeHtml(v.v8)}</span></div>
        <div class="about-row"><span>Node.js</span><span>${escapeHtml(v.node)}</span></div>
        <div class="about-row"><span>System</span><span>${escapeHtml(osName)} (${escapeHtml(api.info.arch)})</span></div>
        <div class="about-row"><span>Profiles</span><span>${state.profiles.filter((p) => !p.guest).length}</span></div>
      </div>
      <div class="about-foot">Made with moonlight and curiosity.<br/>© 2026 Dream Browser Corp</div>`;
    drawerList.appendChild(wrap);
    bindUpdateBlock(wrap);
    document.getElementById("helpNewTabBtn").addEventListener("click", () => createTab(state.homepage));
    document.getElementById("helpSettingsBtn").addEventListener("click", () => openDrawer("settings"));
    document.getElementById("helpProfilesBtn").addEventListener("click", () => openDrawer("profiles"));
    document.getElementById("helpCopyBtn").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const text = [`${APP_FULL_NAME} ${APP_VERSION}`, `Chromium ${v.chrome}`, `Electron ${v.electron}`, `V8 ${v.v8}`, `Node.js ${v.node}`, `${osName} (${api.info.arch})`].join("\n");
      try { await navigator.clipboard.writeText(text); btn.textContent = "Copied ✓"; } catch { btn.textContent = "Couldn't copy"; }
      setTimeout(() => { if (btn.isConnected) btn.textContent = "Copy version info"; }, 1600);
    });
  } else if (state.activeDrawer === "settings") {
    renderSettingsDrawer(animate);
  }
}


function mergeImported(result) {
  let nb = 0;
  let nh = 0;
  const knownBookmarks = new Set(state.bookmarks.map((b) => b.url));
  for (const b of result.bookmarks || []) {
    if (!knownBookmarks.has(b.url)) {
      knownBookmarks.add(b.url);
      state.bookmarks.push({ title: b.title, url: b.url });
      nb++;
    }
  }
  const byUrl = new Map(state.history.map((h) => [h.url, h]));
  for (const h of result.history || []) {
    const ts = Number.isFinite(h.ts) ? h.ts : Date.now();
    const existing = byUrl.get(h.url);
    if (existing) {
      if (ts > existing.ts) existing.ts = ts;
      continue;
    }
    const entry = { title: h.title, url: h.url, ts };
    state.history.push(entry);
    byUrl.set(h.url, entry);
    nh++;
  }
  state.history.sort((a, b) => b.ts - a.ts);
  if (state.history.length > 1000) state.history.length = 1000;
  saveStore();
  renderToolbar(false);
  return { nb, nh };
}

function renderAll() {
  syncProfileUI();
  renderTabs();
  renderToolbar(true);
  renderDrawer(false);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ------------------------------------------------------------------ */
/* Events coming from the main process                                 */
/* ------------------------------------------------------------------ */
function handleShortcut(action) {
  switch (action) {
    case "new-tab": createTab(state.homepage); break;
    case "close-tab": closeTab(state.activeTabId); break;
    case "focus-url": urlInput.focus(); urlInput.select(); break;
    case "reload": reloadPage(); break;
    case "back": goBack(); break;
    case "forward": goForward(); break;
    case "bookmark": toggleBookmark(); break;
    case "downloads": toggleDrawer("downloads"); break;
    case "history": toggleDrawer("history"); break;
    case "bookmarks": toggleDrawer("bookmarks"); break;
    case "next-tab": cycleTab(1); break;
    case "prev-tab": cycleTab(-1); break;
  }
}

function registerMainEvents() {
  api.on("tab:created", ({ id, url, activate }) => {
    state.tabs.push({
      id,
      url,
      title: "",
      favicon: null,
      loading: true,
      canGoBack: false,
      canGoForward: false
    });
    if (activate && url === HOME_URL) focusUrlForTab = id;
    renderTabs();
  });

  api.on("tab:activated", (id) => {
    state.activeTabId = id;
    renderTabs();
    renderToolbar(true);
    if (focusUrlForTab === id) {
      focusUrlForTab = null;
      urlInput.focus();
    }
  });

  api.on("tab:update", (data) => {
    const tab = getTab(data.id);
    if (!tab) return;
    const wasLoading = tab.loading;
    Object.assign(tab, data);

    const top = state.history[0];
    if (top && top.url === tab.url && tab.title && top.title !== tab.title) {
      top.title = tab.title;
      saveStore();
    }

    renderTabs();
    if (tab.id === state.activeTabId) {
      renderToolbar(false);
      if (wasLoading !== tab.loading) statusLeft.textContent = tab.loading ? "Loading…" : "Ready";
    }
    if (state.activeDrawer === "tabs") renderDrawer(false);
  });

  api.on("tab:navigated", ({ url, title }) => {
    recordHistory(url, title);
  });

  api.on("status", (text) => {
    statusLeft.textContent = text || "Ready";
  });

  api.on("layout:snapshot", (dataUrl) => {
    if (!dataUrl) {
      pageSnapshot.classList.remove("show");
      pageSnapshot.removeAttribute("src");
      return;
    }
    // Show a frozen picture of the page, then tell main it can hide the real
    // page view (so the menu can be drawn) without the page visibly vanishing.
    pageSnapshot.src = dataUrl;
    pageSnapshot.classList.add("show");
    const ack = () => requestAnimationFrame(() => requestAnimationFrame(() => api.snapshotShown()));
    pageSnapshot.decode().then(ack, ack);
  });

  // Add / remove sites on the start page.
  api.on("pinned:request", ({ action, title, url }) => {
    if (action === "add") {
      const u = normalizePinUrl(url);
      if (!u || state.pinned.length >= 24 || state.pinned.some((x) => x.url === u)) return;
      state.pinned.push({ title: String(title || "").trim().slice(0, 40) || deriveTitle(u), url: u });
    } else if (action === "remove") {
      state.pinned = state.pinned.filter((x) => x.url !== url);
    } else {
      return;
    }
    applySettings(); // main reloads the start page tabs with the new list
    saveStore();
  });

  api.on("menu:action", (action) => {
    if (String(action).startsWith("ext-")) { handleExtAction(String(action)); return; }
    profileBtn.classList.remove("open");
    runMenuAction(action);
  });
  api.on("tab:menuAction", ({ id, action }) => {
    const tab = getTab(id);
    if (!tab) return;
    if (action === "pin") pinTab(id);
    else if (action === "duplicate") createTab(tab.url);
    else if (action === "close") closeTab(id);
    else if (action === "closeOthers" || action === "closeRight") {
      const idx = state.tabs.findIndex((x) => x.id === id);
      const victims = state.tabs.filter((x, i) => !x.pinned && x.id !== id && (action === "closeOthers" || i > idx)).map((x) => x.id);
      if (state.activeTabId !== id && action === "closeOthers") activateTab(id);
      victims.forEach((v) => closeTab(v));
    }
  });
  api.on("update:status", (u) => {
    state.update = u;
    refreshUpdateBlocks();
    if (u && u.state === "ready") statusLeft.textContent = `Dream ${u.version || ""} is ready - restart to update`;
  });
  api.on("menu:closed", () => { profileBtn.classList.remove("open"); extMenuBtn.classList.remove("active-tool"); extConfirmUid = null; });

  api.on("privacy:blocked", (n) => {
    state.blockedCount = Number(n) || 0;
    const el = document.getElementById("statBlocked");
    if (el) el.textContent = state.blockedCount;
  });

  api.on("shortcut", handleShortcut);

  api.on("download:update", (d) => {
    const idx = state.downloads.findIndex((x) => x.id === d.id);
    if (idx === -1) {
      state.downloads.unshift(d);
      if (state.downloads.length > 100) state.downloads.pop();
      statusLeft.textContent = "Downloading " + d.name;
      openDrawer("downloads");
    } else {
      state.downloads[idx] = d;
    }
    if (d.status !== "progressing") {
      statusLeft.textContent = `${d.name}: ${downloadStatusLabel(d)}`;
      saveStore();
    }
    if (state.activeDrawer === "downloads") renderDrawer(false);
  });
}

/* ------------------------------------------------------------------ */
/* UI event wiring                                                     */
/* ------------------------------------------------------------------ */
newTabBtn.addEventListener("click", () => createTab(state.homepage));
backBtn.addEventListener("click", goBack);
fwdBtn.addEventListener("click", goForward);
reloadBtn.addEventListener("click", reloadPage);
homeBtn.addEventListener("click", goHome);
bookmarkBtn.addEventListener("click", toggleBookmark);
closeDrawerBtn.addEventListener("click", () => toggleDrawer(null));

document.getElementById("historyToggleBtn").addEventListener("click", () => toggleDrawer("history"));
document.getElementById("downloadsToggleBtn").addEventListener("click", () => toggleDrawer("downloads"));
document.getElementById("settingsToggleBtn").addEventListener("click", () => toggleDrawer("settings"));

profileBtn.addEventListener("click", toggleAccountMenu);
accountMenu.addEventListener("click", (e) => e.stopPropagation());
document.addEventListener("click", () => closeAccountMenu());

document.getElementById("menuSignInRow").addEventListener("click", () => {
  closeAccountMenu();
  openAuth();
});

authBackdrop.addEventListener("click", (e) => {
  if (e.target === authBackdrop) closeAuth();
});
document.getElementById("authCloseBtn").addEventListener("click", closeAuth);

document.getElementById("menuProfilesRow").addEventListener("click", () => {
  closeAccountMenu();
  openDrawer("profiles");
});

accountMenu.querySelectorAll("[data-menu-action]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const action = btn.getAttribute("data-menu-action");
    closeAccountMenu();
    if (action === "exit") {
      api.quit();
      return;
    }
    openDrawer(action);
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const ae = document.activeElement;
    if (ae && ae.tagName === "BUTTON") ae.blur(); // don't leave the pressed button highlighted after Esc
    if (auth.open) {
      closeAuth();
      return;
    }
    if (profileBtn.classList.contains("open") || extMenuBtn.classList.contains("active-tool")) {
      closeAccountMenu();
      return;
    }
    if (state.activeDrawer === "settings" && state.activeSettingsSection) {
      state.activeSettingsSection = null;
      renderSettingsDrawer(true);
      return;
    }
    if (state.activeDrawer) {
      state.activeDrawer = null;
      renderDrawer(false);
    }
  }
});

urlForm.addEventListener("submit", (e) => {
  e.preventDefault();
  navigateActiveTab(urlInput.value);
  urlInput.blur();
});

urlInput.addEventListener("focus", () => urlInput.select());

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */
statusRight.textContent = `Chromium ${api.info.versions.chrome} · Electron ${api.info.versions.electron}`;

function sanitizeAccount(a) {
  if (!a || typeof a !== "object" || !PROVIDERS[a.provider] || typeof a.email !== "string") return null;
  return {
    provider: a.provider,
    email: a.email.slice(0, 200),
    name: String(a.name || "").slice(0, 60),
    verified: !!a.verified
  };
}

function sanitizeProfile(p) {
  if (!p || p.guest || typeof p.id !== "string" || typeof p.partition !== "string") return null;
  const okBm = (b) => b && typeof b.url === "string" && typeof b.title === "string";
  return {
    id: p.id,
    name: String(p.name || "Profile").slice(0, 30),
    guest: false,
    partition: p.partition,
    colorIdx: Number.isInteger(p.colorIdx) ? p.colorIdx : 0,
    account: sanitizeAccount(p.account),
    settings: (() => {
      const raw = p.settings || {};
      const merged = { ...DEFAULT_PROFILE_SETTINGS, ...raw };
      if (raw.focusDefaultV !== 2) merged.focusOutlines = false; // focus outlines are now off by default
      return merged;
    })(),
    bookmarks: Array.isArray(p.bookmarks) ? p.bookmarks.filter(okBm) : [],
    history: Array.isArray(p.history) ? p.history : [],
    downloads: Array.isArray(p.downloads) ? p.downloads : [],
    pinned: Array.isArray(p.pinned) ? p.pinned.filter((t) => t && /^https?:\/\//i.test(t.url)).slice(0, 24) : [],
    openTabs: Array.isArray(p.openTabs) ? p.openTabs.filter((u) => typeof u === "string" && u.length < 2000).slice(0, 40) : [],
    lastTabs: []
  };
}

// The old built-in bookmarks (Start Page, MDN, GitHub) are dropped when upgrading.
const OLD_DEFAULT_BOOKMARKS = [
  ["Start Page", HOME_URL],
  ["MDN Web Docs", "https://developer.mozilla.org"],
  ["GitHub", "https://github.com"]
];

(async function init() {
  let saved = null;
  try {
    saved = await api.loadStore();
  } catch { /* first run */ }

  if (saved && Array.isArray(saved.profiles) && saved.profiles.length) {
    state.hardwareAccel = saved.hardwareAccel !== false;
    state.profiles = saved.profiles.map(sanitizeProfile).filter(Boolean);
  }
  if (!state.profiles.length) {
    // First run, or an older single-profile store: everything moves into the first profile.
    const first = newProfileRecord("Personal", { partition: "default" });
    if (saved && saved.settings) {
      const s = saved.settings;
      PROFILE_SETTING_KEYS.forEach((k) => { if (s[k] !== undefined) first.settings[k] = s[k]; });
      state.hardwareAccel = s.hardwareAccel !== false;
      if (Array.isArray(saved.bookmarks)) {
        first.bookmarks = saved.bookmarks.filter((b) =>
          b && typeof b.url === "string" && !OLD_DEFAULT_BOOKMARKS.some(([t, u]) => b.title === t && b.url === u)
        );
      }
      if (Array.isArray(saved.history)) first.history = saved.history;
      if (Array.isArray(saved.downloads)) first.downloads = saved.downloads;
    }
    state.profiles = [first];
    state.activeProfileId = first.id;
  } else {
    state.activeProfileId = state.profiles.some((p) => p.id === saved.activeProfileId)
      ? saved.activeProfileId
      : state.profiles[0].id;
  }
  state.lastRealProfileId = state.activeProfileId;
  loadProfileIntoState(activeProfile());

  applyTheme();
  applySettings();
  applyLanguageUI();
  initBattery();
  syncProfileUI();
  registerMainEvents();
  api.appVersion().then((v) => { if (v) APP_VERSION = v; }).catch(() => {});
  api.updateStatus().then((u) => { if (u) { state.update = u; refreshUpdateBlocks(); } }).catch(() => {});
  syncBounds();
  try { await api.switchProfile(activeProfile().partition); } catch { /* main already uses it */ }
  {
    const prof = activeProfile();
    const saved = prof && state.startupMode === "restore" ? (prof.openTabs || []) : [];
    if (saved.length) saved.forEach((u) => createTab(u));
    else createTab(state.homepage);
  }
  // Let the window appear only once the right theme is painted (no dark/light flash).
  requestAnimationFrame(() => requestAnimationFrame(() => api.shellReady()));
})();
