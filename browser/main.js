const {
  app, BrowserWindow, WebContentsView, ipcMain, session, shell, dialog, Menu, clipboard, safeStorage, webContents, nativeTheme, net
} = require('electron');
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const { pathToFileURL } = require('url');
const importer = require('./importer');

// ---------------------------------------------------------------------------
// Constants & persisted data
// ---------------------------------------------------------------------------
const HOME = 'browser://home';
const START_URL = pathToFileURL(path.join(__dirname, 'start.html')).href;
const storePath = path.join(app.getPath('userData'), 'store.json');

const LANGS = {
  'English (United States)': 'en-US,en',
  'English (United Kingdom)': 'en-GB,en',
  'Romanian': 'ro-RO,ro,en',
  'Deutsch': 'de-DE,de,en',
  'Français': 'fr-FR,fr,en',
  'Español': 'es-ES,es,en'
};

const TRACKERS = [
  'doubleclick.net', 'googlesyndication.com', 'google-analytics.com',
  'googletagmanager.com', 'googleadservices.com', 'adservice.google.com',
  'connect.facebook.net', 'scorecardresearch.com', 'hotjar.com', 'adnxs.com',
  'taboola.com', 'outbrain.com', 'criteo.com', 'amazon-adsystem.com'
];

// Only these permission requests from web pages are granted (there is no
// permission prompt UI yet, so everything else - camera, mic, location,
// notifications - is denied).
const ALLOWED_PERMISSIONS = new Set(['fullscreen', 'clipboard-sanitized-write', 'pointerLock']);

function readStore() {
  try { return JSON.parse(fs.readFileSync(storePath, 'utf8')); } catch { return null; }
}

// Page zoom setting is a percentage (100 = normal); Chromium zoom levels grow by a factor of 1.2 per step.
function zoomLevelFor(percent) {
  const p = Number(percent);
  if (!Number.isFinite(p)) return 0;
  return Math.log(Math.min(300, Math.max(50, p)) / 100) / Math.log(1.2);
}

let blockedCount = 0;
let blockedTimer = null;
function notifyBlocked() {
  if (blockedTimer) return;
  blockedTimer = setTimeout(() => { blockedTimer = null; sendToShell('privacy:blocked', blockedCount); }, 400);
}

const isWebUrl = (u) => typeof u === 'string' && u.length <= 2000 && /^https?:\/\//i.test(u);

function sanitizePinned(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((t) => t && isWebUrl(t.url))
    .slice(0, 24)
    .map((t) => ({ title: String(t.title || '').slice(0, 40), url: t.url }));
}

// The store holds several profiles (version 2). Older stores had a single set of settings.
function activeProfileOf(store) {
  if (!store) return null;
  if (Array.isArray(store.profiles)) {
    return store.profiles.find((p) => p.id === store.activeProfileId) || store.profiles[0] || null;
  }
  return { settings: store.settings || {}, pinned: [], partition: 'default' };
}

const initialStore = readStore();
const initialProfile = activeProfileOf(initialStore);
const initialSettings = initialProfile?.settings || {};
const initialAccel = initialStore?.hardwareAccel ?? initialStore?.settings?.hardwareAccel;
// Must be decided before the app is ready.
if (initialAccel === false) app.disableHardwareAcceleration();

const DEFAULT_SEARCH_URL = 'https://duckduckgo.com/?q=%s';
const isValidSearchTemplate = (s) =>
  typeof s === 'string' && /^https?:\/\/\S+$/i.test(s.trim()) && (s.includes('%s') || /[=\/]$/.test(s.trim()));

const settings = {
  searchUrl: isValidSearchTemplate(initialSettings.searchEngineUrl) ? initialSettings.searchEngineUrl.trim() : DEFAULT_SEARCH_URL,
  blockTrackers: initialSettings.blockTrackers !== false,
  language: initialSettings.language || 'English (United States)',
  theme: ['Dark', 'Midnight', 'Light'].includes(initialSettings.themeMode) ? initialSettings.themeMode : 'Dark',
  sendDnt: initialSettings.sendDnt === true,
  energySaver: false,
  blockPasskeys: initialSettings.blockPasskeys !== false,
  zoomLevel: zoomLevelFor(initialSettings.pageZoom)
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let win = null;
const tabs = new Map(); // id -> { id, view, favicon, failedUrl }
let activeId = null;
let nextTabId = 1;
let bounds = { x: 0, y: 0, width: 800, height: 600 };
let overlayHidden = false; // true while a shell dropdown must be drawn over the page
let fsActive = false;      // HTML fullscreen (e.g. YouTube video)
let baseUserAgent = '';
let downloadCounter = 1;
let overlayToken = 0;      // identifies the latest show/hide request for the page view
let pendingHideToken = 0;  // overlay request waiting for the shell to show its snapshot

// Profiles: every profile has its own Chromium session (cookies, logins, site data).
const validPartition = (p) => typeof p === 'string' && /^(default|(persist:)?dream-[\w-]+)$/.test(p);
let currentPartition = validPartition(initialProfile?.partition) ? initialProfile.partition : 'default';
let pinned = sanitizePinned(initialProfile?.pinned); // sites shown on the start page of the active profile
const configuredSessions = new Set();
const saveAsUrls = new Set(); // image addresses that should ask where to save
let authWin = null;
let googleAuthWcId = null;
const firefoxWcIds = new Set(); // tabs currently showing a Google sign-in page // web contents of the Google sign-in window (gets a Firefox identity)
// Google refuses sign-in from embedded Chromium ("This browser or app may not be secure"),
// so the Google login window identifies as Firefox, which Google accepts.
const FIREFOX_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0';
const sessionFor = (partition) =>
  (!partition || partition === 'default' ? session.defaultSession : session.fromPartition(partition));
const currentSession = () => sessionFor(currentPartition);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
// Solid colour a brand-new page view shows before its first paint (avoids a white flash).
const HOME_BG = { Dark: '#1a1450', Midnight: '#1a1450', Light: '#f3f0ff' };
// Websites read the "dark / light" preference from the system. Point it at Dream's own theme instead.
function applyNativeTheme() {
  try { nativeTheme.themeSource = settings.theme === 'Light' ? 'light' : 'dark'; } catch { /* ignore */ }
}

const SHELL_BG = { Dark: '#101216', Midnight: '#07080c', Light: '#f3f1fb' };
// Colours of the top (tab) bar, used for the window buttons that sit on it.
const TOPBAR = {
  Dark: { color: '#16181d', symbolColor: '#f3f5f8' },
  Midnight: { color: '#0a0b10', symbolColor: '#f3f5f8' },
  Light: { color: '#e9e6f7', symbolColor: '#1f1b4d' }
};
const TOPBAR_HEIGHT = 42;
applyNativeTheme();

function applyTopBarTheme() {
  if (process.platform === 'darwin' || !win || win.isDestroyed() || typeof win.setTitleBarOverlay !== 'function') return;
  const t = TOPBAR[settings.theme] || TOPBAR.Dark;
  try { win.setTitleBarOverlay({ color: t.color, symbolColor: t.symbolColor, height: TOPBAR_HEIGHT }); } catch { /* ignore */ }
}
const themeKey = () => (settings.theme === 'Light' ? 'light' : 'dark');
const homeBg = () => HOME_BG[settings.theme] || HOME_BG.Dark;
const isHome = (url) => url.split('?')[0] === START_URL;
const toLoadable = (url) =>
  (url === HOME ? `${START_URL}?theme=${themeKey()}&tiles=${encodeURIComponent(JSON.stringify(pinned))}` : url);

function toDisplay(tab, url) {
  if (isHome(url)) return HOME;
  if (url.startsWith('data:') && tab.failedUrl) return tab.failedUrl;
  return url;
}

function buildSearchUrl(query) {
  const tpl = isValidSearchTemplate(settings.searchUrl) ? settings.searchUrl : DEFAULT_SEARCH_URL;
  const enc = encodeURIComponent(query);
  return tpl.includes('%s') ? tpl.split('%s').join(enc) : tpl + enc;
}

function sendToShell(channel, ...args) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, ...args);
}

function isTrusted(event) {
  return !!win && !win.isDestroyed() && event.sender === win.webContents;
}

function on(channel, fn) {
  ipcMain.on(channel, (event, ...args) => { if (isTrusted(event)) fn(...args); });
}

function errorPage(url, description) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const THEMES = {
    Dark: { bg: 'radial-gradient(ellipse at 50% 0%, #3a2a9c 0%, #1a1450 40%, #0f0c2e 80%)', text: '#f3f5f8', muted: '#a9a5d6', card: 'rgba(255,255,255,0.06)', border: 'rgba(255,255,255,0.13)', accent: '#b9a8ff', accentSoft: 'rgba(185,168,255,0.16)', glow: 'rgba(124,92,255,0.55)' },
    Midnight: { bg: 'radial-gradient(ellipse at 50% 0%, #1d1745 0%, #0c0b1d 45%, #06070b 85%)', text: '#eef0f6', muted: '#8e92b0', card: 'rgba(255,255,255,0.04)', border: 'rgba(255,255,255,0.09)', accent: '#a894ff', accentSoft: 'rgba(168,148,255,0.14)', glow: 'rgba(110,84,235,0.5)' },
    Light: { bg: 'radial-gradient(ellipse at 50% 0%, #ffffff 0%, #efeaff 45%, #ddd5ff 100%)', text: '#1f1b4d', muted: '#6a65a0', card: 'rgba(255,255,255,0.85)', border: '#d8d0f5', accent: '#5b3fd9', accentSoft: 'rgba(91,63,217,0.1)', glow: 'rgba(124,92,255,0.3)' }
  };
  const T = THEMES[settings.theme] || THEMES.Dark;

  const MESSAGES = {
    ERR_NAME_NOT_RESOLVED: "The server's address could not be found.",
    ERR_INTERNET_DISCONNECTED: "You're not connected to the internet.",
    ERR_CONNECTION_REFUSED: 'The site refused the connection.',
    ERR_CONNECTION_TIMED_OUT: 'The site took too long to respond.',
    ERR_CONNECTION_RESET: 'The connection was reset.',
    ERR_CONNECTION_CLOSED: 'The connection was closed unexpectedly.',
    ERR_ADDRESS_UNREACHABLE: 'The address could not be reached.',
    ERR_SSL_PROTOCOL_ERROR: 'A secure connection could not be made.',
    ERR_CERT_COMMON_NAME_INVALID: "The site's security certificate doesn't match its address.",
    ERR_CERT_DATE_INVALID: "The site's security certificate has expired.",
    ERR_CERT_AUTHORITY_INVALID: "The site's security certificate isn't trusted."
  };
  const code = String(description || '').replace(/^net::/, '');
  const message = MESSAGES[code] || 'Something went wrong while loading this page.';

  let host = '';
  try { host = new URL(url).hostname; } catch { /* not a normal URL */ }
  const canLink = isWebUrl(url);
  const searchHref = host ? settings.searchUrl.replace('%s', encodeURIComponent(host)) : '';
  const retry = canLink ? `<a href="${esc(url)}">Refresh</a>` : 'Refresh';
  const search = searchHref && isWebUrl(searchHref) ? `<a href="${esc(searchHref)}">Search for this site</a>` : 'Search for this site';

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>This page can't be reached</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%}
body{font:15px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:${T.bg};color:${T.text};display:grid;place-items:center;padding:24px}
.wrap{width:min(560px,100%);display:flex;flex-direction:column;align-items:center;text-align:center;gap:18px}
.logo{position:relative;width:84px;height:84px;filter:drop-shadow(0 10px 28px ${T.glow})}
.logo svg.main{width:100%;height:100%}
.badge{position:absolute;right:-8px;bottom:-8px;width:32px;height:32px;border-radius:50%;background:${T.accent};display:grid;place-items:center;border:3px solid ${settings.theme === 'Light' ? '#efeaff' : '#14103a'}}
.badge svg{width:16px;height:16px;stroke:${settings.theme === 'Light' ? '#fff' : '#1a1450'};fill:none;stroke-width:2.6;stroke-linecap:round}
h1{font-size:28px;font-weight:700;letter-spacing:-.5px}
.msg{color:${T.muted};line-height:1.55}
.addr{max-width:100%;padding:9px 16px;border-radius:999px;background:${T.card};border:1px solid ${T.border};color:${T.accent};font:13.5px ui-monospace,Consolas,monospace;word-break:break-all}
.card{width:100%;text-align:left;padding:18px 22px;border-radius:16px;background:${T.card};border:1px solid ${T.border}}
.card h2{font-size:11.5px;font-weight:700;letter-spacing:.9px;text-transform:uppercase;color:${T.muted};margin-bottom:12px}
ul{list-style:none;display:flex;flex-direction:column;gap:11px}
li{display:flex;align-items:center;gap:12px;color:${T.accent};font-weight:600}
li::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:${T.accent};box-shadow:0 0 10px ${T.glow}}
li a{color:inherit;text-decoration:none;border-bottom:1px solid transparent;transition:border-color .15s ease}
li a:hover{border-bottom-color:${T.accent}}
.code{font-size:11.5px;color:${T.muted};letter-spacing:.3px}
.brand{margin-top:6px;font-size:12px;color:${T.muted};display:flex;align-items:center;gap:7px}
.brand b{color:${T.accent};letter-spacing:.4px}
</style></head><body><div class="wrap">
<div class="logo">
<svg class="main" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="eBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d1650"/><stop offset=".55" stop-color="#5b3fd9"/><stop offset="1" stop-color="#4f8cff"/></linearGradient><linearGradient id="eMoon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfc4ff"/></linearGradient><mask id="eCut"><rect width="512" height="512" fill="#fff"/><circle cx="312" cy="232" r="120" fill="#000"/></mask></defs><rect width="512" height="512" rx="112" fill="url(#eBg)"/><circle cx="236" cy="276" r="142" fill="url(#eMoon)" mask="url(#eCut)"/><path fill="#fff" d="M350 145Q350 175 380 175Q350 175 350 205Q350 175 320 175Q350 175 350 145ZM400 247Q400 262 415 262Q400 262 400 277Q400 262 385 262Q400 262 400 247ZM330 290Q330 310 350 310Q330 310 330 330Q330 310 310 310Q330 310 330 290Z"/></svg>
<span class="badge"><svg viewBox="0 0 24 24"><path d="M12 6v7"/><path d="M12 18h.01"/></svg></span>
</div>
<h1>This page can't be reached</h1>
<div class="addr">${esc(url)}</div>
<p class="msg">${esc(message)}</p>
<div class="card"><h2>Try this</h2><ul>
<li><span>Make sure the address is correct</span></li>
<li>${search}</li>
<li>${retry}</li>
</ul></div>
${code ? `<div class="code">${esc(code)}</div>` : ''}
<div class="brand"><span>Dream</span><b>Browse like you're dreaming</b></div>
</div></body></html>`;
  return 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
}

// ---------------------------------------------------------------------------
// Layout: keep the active page view exactly over the shell's viewport box
// ---------------------------------------------------------------------------
function layout() {
  const tab = tabs.get(activeId);
  if (!tab || !win || win.isDestroyed()) return;
  let b = bounds;
  if (fsActive) {
    const [w, h] = win.getContentSize();
    b = { x: 0, y: 0, width: w, height: h };
  }
  tab.view.setBounds(b);
  tab.view.setVisible(!overlayHidden);
  if (menuOpen && menuView) menuView.setBounds(b);
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------
function sendUpdate(id) {
  const tab = tabs.get(id);
  if (!tab || tab.view.webContents.isDestroyed()) return;
  const wc = tab.view.webContents;
  sendToShell('tab:update', {
    id,
    title: wc.getTitle(),
    url: toDisplay(tab, wc.getURL()),
    loading: wc.isLoading(),
    canGoBack: wc.navigationHistory.canGoBack(),
    canGoForward: wc.navigationHistory.canGoForward(),
    favicon: tab.favicon || null,
    failed: !!tab.failedUrl,
    muted: wc.isAudioMuted(),
    audible: wc.isCurrentlyAudible()
  });
}


// ---------------------------------------------------------------------------
// Extensions (real Chrome extensions, loaded into the profile's own session)
// Installed per profile. Dream runs extensions through Electron's extension support, which covers content scripts,
// storage and many chrome.* APIs, but not everything (for example blocking web-request rules).
// ---------------------------------------------------------------------------
const extStoreFile = () => path.join(app.getPath('userData'), 'extensions.json');
const extRoot = () => path.join(app.getPath('userData'), 'extensions');
const readExtStore = () => { try { return JSON.parse(fs.readFileSync(extStoreFile(), 'utf8')) || {}; } catch { return {}; } };
const writeExtStore = (o) => { fs.mkdirSync(path.dirname(extStoreFile()), { recursive: true }); fs.writeFileSync(extStoreFile(), JSON.stringify(o)); };
const extApi = (ses) => ses.extensions || ses;
const loadedExt = new Map(); // "partition|dir" -> extension id
const canUseExtensions = (partition) => validPartition(partition) && !String(partition).startsWith('dream-guest');
const partKey = (partition) => String(partition).replace(/[^\w-]/g, '_');

function readManifest(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8').replace(/^\uFEFF/, '')); } catch { return null; }
}

function localized(dir, manifest, s) {
  if (typeof s !== 'string' || !s.startsWith('__MSG_')) return s;
  const key = s.slice(6, -2).toLowerCase();
  for (const l of [manifest.default_locale, 'en', 'en_US'].filter(Boolean)) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(dir, '_locales', l, 'messages.json'), 'utf8').replace(/^\uFEFF/, ''));
      const hit = Object.keys(j).find((k) => k.toLowerCase() === key);
      if (hit && j[hit] && j[hit].message) return j[hit].message;
    } catch { /* try next */ }
  }
  return s;
}

function extIconDataUrl(dir, manifest) {
  const action = manifest.action || manifest.browser_action || {};
  const icons = manifest.icons || action.default_icon;
  let rel = null;
  if (typeof icons === 'string') rel = icons;
  else if (icons && typeof icons === 'object') {
    const sizes = Object.keys(icons).map(Number).filter(Boolean).sort((a, b) => b - a);
    const pick = sizes.find((s) => s <= 64) || sizes[sizes.length - 1];
    rel = icons[pick];
  }
  if (!rel) return '';
  try {
    const f = path.resolve(dir, rel);
    if (!f.startsWith(path.resolve(dir))) return '';
    const buf = fs.readFileSync(f);
    if (buf.length > 300000) return '';
    const e = path.extname(f).slice(1).toLowerCase();
    const mime = e === 'svg' ? 'image/svg+xml' : e === 'jpg' ? 'image/jpeg' : 'image/' + (e || 'png');
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch { return ''; }
}

async function loadExtEntry(partition, entry) {
  const key = partition + '|' + entry.dir;
  if (loadedExt.has(key)) return null;
  const ext = await extApi(sessionFor(partition)).loadExtension(entry.dir, { allowFileAccess: true });
  loadedExt.set(key, ext.id);
  return ext;
}

async function loadExtensionsFor(partition) {
  if (!canUseExtensions(partition)) return;
  const entries = readExtStore()[partition] || [];
  for (const e of entries) {
    if (!e.enabled || !fs.existsSync(e.dir)) continue;
    try { await loadExtEntry(partition, e); } catch { /* an extension that fails to load is skipped */ }
  }
}

function extList(partition) {
  const entries = readExtStore()[partition] || [];
  return entries.map((e) => {
    const mf = readManifest(e.dir);
    if (!mf) return null;
    const action = mf.action || mf.browser_action || {};
    return {
      uid: e.uid,
      storeId: e.storeId || '',
      name: String(localized(e.dir, mf, mf.name) || 'Extension').slice(0, 80),
      version: String(mf.version || ''),
      description: String(localized(e.dir, mf, mf.description) || '').slice(0, 220),
      enabled: !!e.enabled,
      running: loadedExt.has(partition + '|' + e.dir),
      icon: extIconDataUrl(e.dir, mf),
      hasOptions: !!((mf.options_ui && mf.options_ui.page) || mf.options_page),
      hasPopup: !!action.default_popup
    };
  }).filter(Boolean);
}

// --- minimal ZIP reader (Chrome Web Store packages are zip files behind a CRX header) ---
function unzipTo(buf, destDir) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('The downloaded file is not a valid extension package.');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const root = path.resolve(destDir);
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('The extension package is damaged.');
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/') || name.startsWith('_metadata/')) continue;
    const target = path.resolve(root, name);
    if (!target.startsWith(root + path.sep)) continue; // never write outside the extension folder
    const lhName = buf.readUInt16LE(localOff + 26);
    const lhExtra = buf.readUInt16LE(localOff + 28);
    const start = localOff + 30 + lhName + lhExtra;
    const raw = buf.subarray(start, start + compSize);
    const data = method === 0 ? raw : zlib.inflateRawSync(raw);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
  }
}

async function downloadStoreExtension(id, destDir) {
  const full = process.versions.chrome;
  const major = String(full).split('.')[0];
  const attempts = [
    'https://clients2.google.com/service/update2/crx?response=redirect&os=win&arch=x64&os_arch=x86_64&nacl_arch=x86-64' +
      `&prod=chromiumcrx&prodchannel=&prodversion=${full}&lang=en-US&acceptformat=crx2,crx3` +
      `&x=${encodeURIComponent('id=' + id + '&installsource=ondemand&uc')}`,
    `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=${major}.0.0.0&acceptformat=crx2,crx3&x=${encodeURIComponent('id=' + id + '&uc')}`,
    `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=131.0.6778.69&acceptformat=crx2,crx3&x=${encodeURIComponent('id=' + id + '&uc')}`
  ];
  let lastProblem = 'no answer';
  for (const url of attempts) {
    try {
      const res = await net.fetch(url, { redirect: 'follow', headers: { 'User-Agent': baseUserAgent || 'Mozilla/5.0' } });
      if (!res.ok) { lastProblem = 'HTTP ' + res.status; continue; }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 16 || buf.toString('latin1', 0, 4) !== 'Cr24') { lastProblem = 'the store sent no package'; continue; }
      if (buf.length > 80 * 1024 * 1024) throw new Error('That extension is too large.');
      const version = buf.readUInt32LE(4);
      const zipStart = version === 3 ? 12 + buf.readUInt32LE(8) : 16 + buf.readUInt32LE(8) + buf.readUInt32LE(12);
      unzipTo(buf.subarray(zipStart), destDir);
      return;
    } catch (e) {
      if (/too large|damaged|valid extension package/.test(String(e && e.message))) throw e;
      lastProblem = String((e && e.message) || e).slice(0, 80);
    }
  }
  throw new Error('The Chrome Web Store did not provide this extension (' + lastProblem + '). Check your internet connection, or try again in a moment.');
}

async function installStoreExtension(id) {
  if (!canUseExtensions(currentPartition)) return { ok: false, error: 'Guest sessions can\'t use extensions.' };
  if ((readExtStore()[currentPartition] || []).some((e) => e.storeId === id)) return { ok: false, error: 'That extension is already installed.' };
  const uid = 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const dir = path.join(extRoot(), partKey(currentPartition), uid);
  try {
    fs.mkdirSync(dir, { recursive: true });
    await downloadStoreExtension(id, dir);
    if (!readManifest(dir)) throw new Error('The package has no manifest.');
  } catch (e) {
    fs.rmSync(dir, { recursive: true, force: true });
    return { ok: false, error: String((e && e.message) || e).slice(0, 220) };
  }
  return registerExtension(currentPartition, dir, uid, 'store', id);
}

async function registerExtension(partition, dir, uid, source, storeId) {
  const store = readExtStore();
  const list = store[partition] || [];
  const entry = { uid, dir, enabled: true, source, storeId: storeId || '' };
  try {
    await loadExtEntry(partition, entry);
  } catch (e) {
    fs.rmSync(dir, { recursive: true, force: true });
    return { ok: false, error: 'Dream could not run this extension: ' + String((e && e.message) || e).slice(0, 160) };
  }
  list.push(entry);
  store[partition] = list;
  writeExtStore(store);
  return { ok: true };
}


// ---------------------------------------------------------------------------
// Automatic updates (electron-updater). Dream looks for a newer version in the background, downloads it, and
// installs it when you restart (or when you close Dream). Where it looks is set in package.json -> build.publish.
// ---------------------------------------------------------------------------
let autoUpdater = null;
try { ({ autoUpdater } = require('electron-updater')); } catch { autoUpdater = null; }
let updateState = { state: app.isPackaged && autoUpdater ? 'idle' : 'dev' };
let manualUpdateCheck = false;

function setUpdate(s) {
  updateState = s;
  sendToShell('update:status', s);
}

function checkUpdates(manual) {
  if (!autoUpdater || !app.isPackaged) return;
  if (updateState.state === 'checking' || updateState.state === 'downloading' || updateState.state === 'ready') return;
  manualUpdateCheck = !!manual;
  autoUpdater.checkForUpdates().catch(() => {});
}

function initUpdater() {
  if (!autoUpdater || !app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.on('checking-for-update', () => setUpdate({ state: 'checking' }));
  autoUpdater.on('update-available', (info) => setUpdate({ state: 'downloading', version: info.version, percent: 0 }));
  autoUpdater.on('update-not-available', () => setUpdate({ state: manualUpdateCheck ? 'none' : 'idle' }));
  autoUpdater.on('download-progress', (p) => setUpdate({ state: 'downloading', version: updateState.version, percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (info) => setUpdate({ state: 'ready', version: info.version }));
  autoUpdater.on('error', (err) => {
    // Automatic checks fail quietly (for example when offline); only a manual check shows the problem.
    if (manualUpdateCheck) setUpdate({ state: 'error', error: String((err && err.message) || err).split('\n')[0].slice(0, 160) });
    else setUpdate({ state: 'idle' });
  });
  setTimeout(() => checkUpdates(false), 12000);
  setInterval(() => checkUpdates(false), 4 * 60 * 60 * 1000);
}

// ---------------------------------------------------------------------------
// Account menu: its own transparent layer above the page, so the page keeps running while it is open
// (hiding the page view froze videos, TikTok and so on).
// ---------------------------------------------------------------------------
let menuView = null;
let menuOpen = false;
let menuReady = false;
let menuPending = null;

function ensureMenuView() {
  if (menuView) return;
  menuView = new WebContentsView({
    webPreferences: { preload: path.join(__dirname, 'menu-preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  menuView.setBackgroundColor('#00000000');
  menuView.webContents.on('will-navigate', (e) => e.preventDefault());
  menuView.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  menuView.webContents.once('did-finish-load', () => {
    menuReady = true;
    if (menuPending && menuOpen) menuView.webContents.send('menu:render', menuPending);
  });
  menuView.webContents.loadFile(path.join(__dirname, 'menu.html')).catch(() => {});
}

function raiseMenu() {
  if (!menuOpen || !menuView || !win || win.isDestroyed()) return;
  try { win.contentView.addChildView(menuView); } catch { /* ignore */ }
  menuView.setBounds(bounds);
}

let menuHideTimer = null;

function showMenu(data) {
  if (!win || win.isDestroyed()) return;
  ensureMenuView();
  clearTimeout(menuHideTimer);
  menuPending = data;
  menuOpen = true;
  raiseMenu();
  if (menuReady) menuView.webContents.send('menu:render', data);
  menuView.webContents.focus();
}

function hideMenu() {
  if (!menuOpen) return;
  menuOpen = false;
  const remove = () => {
    try { if (win && !win.isDestroyed() && menuView) win.contentView.removeChildView(menuView); } catch { /* ignore */ }
    try { if (win && !win.isDestroyed()) win.webContents.focus(); } catch { /* ignore */ }
  };
  clearTimeout(menuHideTimer);
  if (menuReady && menuView) {
    menuView.webContents.send('menu:out'); // play the fade-out, then take the layer away
    menuHideTimer = setTimeout(remove, 150);
  } else {
    remove();
  }
}

function activateTab(id) {
  const tab = tabs.get(id);
  if (!tab || !win) return;
  const current = tabs.get(activeId);
  if (current && current !== tab) win.contentView.removeChildView(current.view);
  activeId = id;
  win.contentView.addChildView(tab.view); // added last = drawn on top of the shell
  layout();
  raiseMenu();
  sendToShell('tab:activated', id);
  sendUpdate(id);
}

// ---------------------------------------------------------------------------
// Pop-ups (e.g. "Sign in with Google" on TikTok, X, Canva) must be real windows that keep
// a link to the page that opened them, otherwise the sign-in can't report back and stays blank.
// ---------------------------------------------------------------------------
const SIGNIN_POPUP_RE = /^https:\/\/(accounts\.google\.com|login\.microsoftonline\.com|login\.live\.com|appleid\.apple\.com|www\.facebook\.com\/(v[\d.]+\/)?dialog|github\.com\/login\/oauth|(api\.)?(twitter|x)\.com\/(i\/)?oauth|discord\.com\/oauth2|id\.twitch\.tv|auth\.openai\.com|www\.linkedin\.com\/oauth)/i;

function popupHandler({ url, features, disposition }) {
  // Only real script pop-ups (window.open with a size) become small windows. A normal "Sign in" link that opens
  // a new page (like the one on workspace.google.com/gmail) opens as a regular tab instead.
  const isPopup = disposition === 'new-window' || !!features;
  if (!isPopup) {
    if (url) createTab(url, true);
    return { action: 'deny' };
  }
  if (url && !/^(https?:|about:blank)/i.test(url)) return { action: 'deny' };
  return {
    action: 'allow',
    overrideBrowserWindowOptions: {
      width: 500,
      height: 720,
      parent: win || undefined,
      autoHideMenuBar: true,
      backgroundColor: '#ffffff',
      icon: path.join(__dirname, 'build', 'icon.png')
      // no webPreferences override: the pop-up must match the page that opened it so the sign-in can report back
    }
  };
}

const IDP_HOST_RE = /(^|\.)(google\.com|youtube\.com|live\.com|microsoftonline\.com|microsoft\.com|apple\.com|facebook\.com|github\.com|discord\.com|twitch\.tv|linkedin\.com|x\.com|twitter\.com)$/i;
const baseDomain = (host) => String(host).split('.').slice(-2).join('.');

// Some sites finish "Continue with Google" by loading their own page inside the little popup and never tell the
// page that opened it. When the popup comes back to the opener's own site after the provider's sign-in, close it
// and reload the opener, so the login shows in the normal browser tab.
function trackSignInPopup(opener, child) {
  let openerBase = '';
  try { openerBase = baseDomain(new URL(opener.getURL()).hostname); } catch { /* ignore */ }
  if (!openerBase) return;
  const cwc = child.webContents;
  let sawIdp = false;
  let scheduled = false;
  const finish = () => {
    if (child.isDestroyed()) return;
    child.close();
    setTimeout(() => { if (!opener.isDestroyed()) opener.reload(); }, 350);
  };
  const onNav = (ev, ...rest) => {
    const url = ev && ev.url ? ev.url : rest[0];
    const isMain = ev && ev.isMainFrame !== undefined ? ev.isMainFrame : rest[2];
    if (!isMain || !url) return;
    let host = '';
    try { host = new URL(url).hostname; } catch { return; }
    if (baseDomain(host) === openerBase) {
      if (sawIdp && !scheduled) {
        scheduled = true;
        let done = false;
        const go = () => { if (done) return; done = true; setTimeout(finish, 2500); };
        cwc.once('did-stop-loading', go);
        setTimeout(go, 8000);
      }
    } else if (IDP_HOST_RE.test(host)) {
      sawIdp = true;
    }
  };
  cwc.on('did-start-navigation', onNav);
  cwc.on('did-redirect-navigation', onNav);
}

function adoptPopup(child) {
  try { child.setMenu(null); } catch { /* ignore */ }
  child.webContents.setWindowOpenHandler(popupHandler);
  child.webContents.on('did-create-window', adoptPopup);
}

// ---------------------------------------------------------------------------
// Passkeys: Windows Security keeps asking "Choose a passkey" during sign-in. page-patch.js (a small preload)
// tells pages that a built-in passkey authenticator isn't available, so sites use the password instead.
// It only touches two PublicKeyCredential checks; nothing else about the browser is changed.
// ---------------------------------------------------------------------------
const PAGE_PATCH_PRELOAD = path.join(__dirname, 'page-patch.js');

// Gmail and Google sign-in refuse embedded browsers. On those pages Dream identifies as Firefox.
const GOOGLE_SIGNIN_HOSTS = new Set(['accounts.google.com', 'mail.google.com']);
const wantsGoogleIdentity = (url) => {
  try { return GOOGLE_SIGNIN_HOSTS.has(new URL(url).hostname); } catch { return false; }
};

// NOTE: Electron reloads the visible page if the user agent is changed while a page is loading, so the identity is
// only switched (a) before Dream itself loads an address, (b) when a click/redirect is paused and re-issued, or
// (c) once a page has finished loading. Never in the middle of a load.
function updateGoogleIdentity(wc, url, restoreOnly = false) {
  let host = '';
  try { host = new URL(url).hostname; } catch { return; }
  const want = GOOGLE_SIGNIN_HOSTS.has(host);
  const has = firefoxWcIds.has(wc.id);
  if (want && !has) {
    if (restoreOnly) return;
    firefoxWcIds.add(wc.id);
    wc.setUserAgent(FIREFOX_UA);
  } else if (!want && has) {
    firefoxWcIds.delete(wc.id);
    try { wc.setUserAgent(wc.session.getUserAgent()); } catch { /* ignore */ }
  }
}

function createTab(url, activate = true) {
  const id = nextTabId++;
  const ses = currentSession();
  setupSession(ses);
  const view = new WebContentsView({
    webPreferences: {
      sandbox: true, contextIsolation: true, nodeIntegration: false, session: ses, preload: PAGE_PATCH_PRELOAD,
      // Energy saver: videos in new tabs wait for a click instead of autoplaying.
      autoplayPolicy: settings.energySaver ? 'document-user-activation-required' : 'no-user-gesture-required'
    }
  });
  view.setBackgroundColor(url === HOME ? homeBg() : '#ffffff');
  const tab = { id, view, favicon: null, failedUrl: null };
  tabs.set(id, tab);
  wireTab(tab);

  sendToShell('tab:created', { id, url, activate });
  // Load right away (never wait on the passkey block), then register the block in the background.
  updateGoogleIdentity(view.webContents, url);
  view.webContents.loadURL(toLoadable(url)).catch(() => {});
  if (activate) activateTab(id);
  return id;
}

function closeTab(id, nextId) {
  const tab = tabs.get(id);
  if (!tab) return;
  if (activeId === id) {
    win.contentView.removeChildView(tab.view);
    activeId = null;
  }
  tabs.delete(id);
  try { tab.view.webContents.close(); } catch { /* already gone */ }
  if (nextId && tabs.has(nextId)) activateTab(nextId);
}

function closeAllTabs() {
  for (const tab of tabs.values()) {
    if (win && !win.isDestroyed()) {
      try { win.contentView.removeChildView(tab.view); } catch { /* not attached */ }
    }
    try { tab.view.webContents.close(); } catch { /* already gone */ }
  }
  tabs.clear();
  activeId = null;
}

function refreshHomeTabs() {
  for (const t of tabs.values()) {
    const wc = t.view.webContents;
    if (wc.isDestroyed() || !isHome(wc.getURL())) continue;
    wc.loadURL(toLoadable(HOME)).catch(() => {});
  }
}

function wireTab(tab) {
  const { id, view } = tab;
  const wc = view.webContents;

  wc.once('dom-ready', () => { if (settings.zoomLevel) wc.setZoomLevel(settings.zoomLevel); });
  wc.on('page-title-updated', () => sendUpdate(id));
  wc.on('audio-state-changed', () => sendUpdate(id));
  wc.on('did-start-loading', () => sendUpdate(id));
  wc.on('did-stop-loading', () => sendUpdate(id));
  wc.on('page-favicon-updated', (_e, favicons) => { tab.favicon = favicons[0] || null; sendUpdate(id); });

  const navigated = (url) => {
    // The start page uses a themed base colour; real websites need the normal white one.
    if (!url.startsWith('data:')) view.setBackgroundColor(isHome(url) ? homeBg() : '#ffffff');
    if (!url.startsWith('data:')) tab.failedUrl = null;
    sendUpdate(id);
    if (!url.startsWith('data:')) {
      sendToShell('tab:navigated', { id, url: toDisplay(tab, url), title: wc.getTitle() });
    }
  };
  wc.on('did-navigate', (_e, url) => navigated(url));
  wc.on('did-navigate-in-page', (_e, url, isMainFrame) => { if (isMainFrame) navigated(url); });

  wc.on('did-fail-load', (_e, code, description, validatedUrl, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3 = aborted by a newer navigation
    tab.failedUrl = validatedUrl;
    wc.loadURL(errorPage(validatedUrl, description)).catch(() => {});
  });

  // Searches typed on the start page come through as ?q=...; send them to the chosen search engine.
  wc.on('will-navigate', (event, maybeUrl) => {
    const url = typeof maybeUrl === 'string' ? maybeUrl : event.url;
    if (!url || !isHome(wc.getURL()) || !isHome(url)) return;
    let params;
    try { params = new URL(url).searchParams; } catch { return; }
    // Add / remove a site tile on the start page.
    const pin = params.get('pin');
    if (pin === 'add' || pin === 'remove') {
      event.preventDefault();
      sendToShell('pinned:request', { action: pin, title: params.get('title') || '', url: params.get('url') || '' });
      return;
    }
    let q = params.get('q');
    if (q === null) return;
    event.preventDefault();
    q = q.trim();
    if (q) wc.loadURL(buildSearchUrl(q)).catch(() => {});
  });

  wc.on('update-target-url', (_e, url) => sendToShell('status', url));

  wc.setWindowOpenHandler(popupHandler);
  wc.on('did-create-window', (child) => { adoptPopup(child); trackSignInPopup(wc, child); });
  {
    // Heading into Gmail / Google sign-in with the normal identity: pause that navigation, switch to the Firefox
    // identity while nothing is loading, then load the same address again.
    const onEnter = (ev, maybeUrl) => {
      const url = typeof maybeUrl === 'string' ? maybeUrl : ev && ev.url;
      if (!url || !wantsGoogleIdentity(url) || firefoxWcIds.has(wc.id)) return;
      ev.preventDefault();
      setImmediate(() => {
        if (wc.isDestroyed()) return;
        updateGoogleIdentity(wc, url);
        wc.loadURL(url).catch(() => {});
      });
    };
    wc.on('will-navigate', onEnter);
    wc.on('will-redirect', onEnter);
    // Back to the normal identity once a non-Google page has finished loading.
    wc.on('did-stop-loading', () => { if (!wc.isDestroyed()) updateGoogleIdentity(wc, wc.getURL(), true); });
    const wcId = wc.id;
    wc.once('destroyed', () => firefoxWcIds.delete(wcId));
  }

  wc.on('enter-html-full-screen', () => { fsActive = true; win.setFullScreen(true); layout(); });
  wc.on('leave-html-full-screen', () => { fsActive = false; win.setFullScreen(false); layout(); });

  wc.on('before-input-event', handleInput);

  wc.on('context-menu', (_e, p) => {
    const t = [];
    if (p.linkURL) {
      t.push(
        { label: 'Open link in new tab', click: () => createTab(p.linkURL, false) },
        { label: 'Copy link address', click: () => clipboard.writeText(p.linkURL) },
        { type: 'separator' }
      );
    }
    if (p.mediaType === 'image' && p.srcURL) {
      t.push(
        { label: 'Save image as…', click: () => { saveAsUrls.add(p.srcURL); wc.downloadURL(p.srcURL); } },
        { label: 'Copy image', click: () => wc.copyImageAt(p.x, p.y) },
        { label: 'Copy image address', click: () => clipboard.writeText(p.srcURL) },
        { label: 'Open image in new tab', click: () => createTab(p.srcURL, false) },
        { type: 'separator' }
      );
    }
    if (p.isEditable) {
      t.push(
        { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' },
        { type: 'separator' }
      );
    } else if (p.selectionText) {
      t.push({ role: 'copy' }, { type: 'separator' });
    }
    t.push(
      { label: 'Back', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'Forward', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
      { label: 'Reload', click: () => reloadTab(tab) },
      { type: 'separator' },
      { label: 'Inspect', click: () => wc.inspectElement(p.x, p.y) }
    );
    Menu.buildFromTemplate(t).popup({ window: win });
  });
}

function reloadTab(tab) {
  const wc = tab.view.webContents;
  if (tab.failedUrl) {
    const u = tab.failedUrl;
    tab.failedUrl = null;
    wc.loadURL(u).catch(() => {});
  } else {
    wc.reload();
  }
}

// ---------------------------------------------------------------------------
// Keyboard shortcuts (work whether the shell UI or a web page has focus)
// ---------------------------------------------------------------------------
function handleInput(event, input) {
  if (input.type !== 'keyDown') return;
  const ctrl = input.control || input.meta;
  const k = input.key;
  const lk = k.toLowerCase();
  const active = tabs.get(activeId);
  let action = null;

  if (ctrl && !input.alt) {
    if (k === '=' || k === '+') return zoom(event, active, +0.5);
    if (k === '-' || k === '_') return zoom(event, active, -0.5);
    if (k === '0') return zoom(event, active, 0);

    if (!input.shift) {
      if (lk === 't') action = 'new-tab';
      else if (lk === 'w') action = 'close-tab';
      else if (lk === 'l') action = 'focus-url';
      else if (lk === 'r') action = 'reload';
      else if (lk === 'd') action = 'bookmark';
      else if (lk === 'j') action = 'downloads';
      else if (lk === 'h') action = 'history';
      else if (k === 'Tab') action = 'next-tab';
    } else {
      if (k === 'Tab') action = 'prev-tab';
      else if (lk === 'b') action = 'bookmarks';
      else if (lk === 'r' && active) { event.preventDefault(); active.view.webContents.reloadIgnoringCache(); return; }
      else if (lk === 'i' && active) { event.preventDefault(); active.view.webContents.openDevTools({ mode: 'detach' }); return; }
    }
  } else if (input.alt && !ctrl) {
    if (k === 'ArrowLeft') action = 'back';
    else if (k === 'ArrowRight') action = 'forward';
  } else if (!ctrl && !input.alt && !input.shift) {
    if (k === 'F5') action = 'reload';
    else if (k === 'F6') action = 'focus-url';
    else if (k === 'F12' && active) { event.preventDefault(); active.view.webContents.openDevTools({ mode: 'detach' }); return; }
  }

  if (action) {
    event.preventDefault();
    if (action === 'focus-url') win.webContents.focus();
    sendToShell('shortcut', action);
  }
}

function zoom(event, tab, delta) {
  event.preventDefault();
  if (!tab) return;
  const wc = tab.view.webContents;
  wc.setZoomLevel(delta === 0 ? 0 : Math.max(-3, Math.min(5, wc.getZoomLevel() + delta)));
}

// ---------------------------------------------------------------------------
// Window
// ---------------------------------------------------------------------------
function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 800,
    minHeight: 500,
    backgroundColor: SHELL_BG[settings.theme] || '#101216',
    show: false,
    title: 'Dream',
    icon: path.join(__dirname, 'build', 'icon.png'),
    // No system title bar: the tab strip is the top bar and the window buttons sit on it.
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    ...(process.platform === 'darwin' ? {} : {
      titleBarOverlay: {
        color: (TOPBAR[settings.theme] || TOPBAR.Dark).color,
        symbolColor: (TOPBAR[settings.theme] || TOPBAR.Dark).symbolColor,
        height: TOPBAR_HEIGHT
      }
    }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  // Safety net: show the window even if the shell never reports ready.
  setTimeout(() => { if (win && !win.isDestroyed() && !win.isVisible()) win.show(); }, 3000);
  win.webContents.on('before-input-event', handleInput);
  win.on('resize', layout);
  win.on('enter-full-screen', layout);
  win.on('leave-full-screen', layout);
  win.on('closed', () => { win = null; tabs.clear(); activeId = null; });
}

// ---------------------------------------------------------------------------
// Session setup: user agent, language, tracker blocking, permissions, downloads
// ---------------------------------------------------------------------------
function applyLanguage(language) {
  const accept = LANGS[language] || LANGS['English (United States)'];
  for (const ses of configuredSessions) ses.setUserAgent(baseUserAgent, accept);
}

function initUserAgent() {
  // Look like a normal Chromium browser (some sites block "Electron" user agents).
  const nameToken = new RegExp('\\s' + app.getName().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\/\\S+');
  baseUserAgent = session.defaultSession.getUserAgent().replace(/\sElectron\/\S+/, '').replace(nameToken, '');
}

function setupSession(ses) {
  if (configuredSessions.has(ses)) return;
  configuredSessions.add(ses);
  ses.setUserAgent(baseUserAgent, LANGS[settings.language] || LANGS['English (United States)']);

  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    if (settings.blockTrackers) {
      try {
        const host = new URL(details.url).hostname;
        if (TRACKERS.some((d) => host === d || host.endsWith('.' + d))) {
          blockedCount++;
          notifyBlocked();
          return callback({ cancel: true });
        }
      } catch { /* ignore malformed URLs */ }
    }
    callback({});
  });

  ses.webRequest.onBeforeSendHeaders({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    const headers = details.requestHeaders;
    if ((googleAuthWcId !== null && details.webContentsId === googleAuthWcId) || firefoxWcIds.has(details.webContentsId)) {
      for (const k of Object.keys(headers)) if (/^sec-ch-ua/i.test(k)) delete headers[k];
      headers['User-Agent'] = FIREFOX_UA;
    }
    if (settings.sendDnt) {
      headers['DNT'] = '1';
      headers['Sec-GPC'] = '1';
    }
    callback({ requestHeaders: headers });
  });

  ses.setPermissionRequestHandler((_wc, permission, callback) => callback(ALLOWED_PERMISSIONS.has(permission)));
  ses.setPermissionCheckHandler((_wc, permission) => ALLOWED_PERMISSIONS.has(permission));

  ses.on('will-download', (_event, item) => {
    const dir = app.getPath('downloads');
    const parsed = path.parse(item.getFilename() || 'download');
    let target = path.join(dir, parsed.base);
    for (let n = 1; fs.existsSync(target); n++) target = path.join(dir, `${parsed.name} (${n})${parsed.ext}`);
    const askWhere = saveAsUrls.delete(item.getURL());
    if (askWhere) item.setSaveDialogOptions({ title: 'Save image as', defaultPath: target });
    else item.setSavePath(target);
    const current = () => item.getSavePath() || target;

    const id = `dl-${Date.now()}-${downloadCounter++}`;
    const push = (status) => sendToShell('download:update', {
      id,
      name: path.basename(current()),
      total: item.getTotalBytes(),
      received: item.getReceivedBytes(),
      status,
      path: current()
    });

    push('progressing');
    let last = 0;
    item.on('updated', (_e, state) => {
      const now = Date.now();
      if (now - last > 400) { last = now; push(state === 'interrupted' ? 'interrupted' : 'progressing'); }
    });
    item.once('done', (_e, state) => push(state)); // completed | cancelled | interrupted
  });
}

// ---------------------------------------------------------------------------
// Account sign-in (Google / Microsoft / Yahoo)
// The real provider login page opens in a window that uses the active profile's
// own session, so the login stays inside that profile only.
// ---------------------------------------------------------------------------
const AUTH = {
  google: {
    label: 'Google',
    start: 'https://accounts.google.com/ServiceLogin?continue=' + encodeURIComponent('https://myaccount.google.com/'),
    loginHosts: ['accounts.google.com'],
    cookieDomains: ['google.com'],
    authCookies: ['SAPISID', '__Secure-3PAPISID', 'SID']
  },
  microsoft: {
    label: 'Microsoft',
    start: 'https://login.live.com/',
    loginHosts: ['login.live.com', 'login.microsoftonline.com'],
    cookieDomains: ['live.com', 'microsoftonline.com', 'microsoft.com'],
    authCookies: ['MSPAuth', 'ESTSAUTH', 'ESTSAUTHPERSISTENT', 'MSPPre']
  },
  yahoo: {
    label: 'Yahoo',
    start: 'https://login.yahoo.com/?.done=' + encodeURIComponent('https://www.yahoo.com/'),
    loginHosts: ['login.yahoo.com'],
    cookieDomains: ['yahoo.com'],
    authCookies: ['T', 'Y'],
    requireAll: true
  }
};

const domainMatches = (cookieDomain, list) => {
  const d = String(cookieDomain || '').replace(/^\./, '');
  return list.some((x) => d === x || d.endsWith('.' + x));
};

async function hasAuthCookie(ses, def) {
  try {
    const all = await ses.cookies.get({});
    const names = new Set(all.filter((c) => domainMatches(c.domain, def.cookieDomains)).map((c) => c.name));
    return def.requireAll ? def.authCookies.every((n) => names.has(n)) : def.authCookies.some((n) => names.has(n));
  } catch {
    return false;
  }
}

async function clearProviderCookies(ses, providerId) {
  const def = AUTH[providerId];
  if (!def) return;
  try {
    const all = await ses.cookies.get({});
    for (const c of all) {
      if (!domainMatches(c.domain, def.cookieDomains)) continue;
      const host = String(c.domain).replace(/^\./, '');
      try { await ses.cookies.remove(`http${c.secure ? 's' : ''}://${host}${c.path || '/'}`, c.name); } catch { /* ignore */ }
    }
  } catch { /* ignore */ }
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
function findEmail(text) {
  const matches = String(text || '').replace(/\\u0040/gi, '@').match(EMAIL_RE) || [];
  for (const m of matches) {
    if (/\.(png|jpe?g|gif|svg|webp|css|js)$/i.test(m)) continue;
    if (/@(microsoft|example|sentry|google)\.com$/i.test(m) && !/@(gmail|googlemail)\.com$/i.test(m)) continue;
    if (/^(noreply|no-reply|support|privacy|help|abuse)@/i.test(m)) continue;
    return m;
  }
  return null;
}

// Opens a hidden window in the profile's session and waits until an email address shows up on the page.
function scrapeEmail(ses, url) {
  return new Promise((resolve) => {
    let done = false;
    let timer = null;
    let timeout = null;
    const w = new BrowserWindow({
      show: false,
      width: 1000,
      height: 800,
      webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false }
    });
    const finish = (value) => {
      if (done) return;
      done = true;
      clearInterval(timer);
      clearTimeout(timeout);
      if (!w.isDestroyed()) w.destroy();
      resolve(value);
    };
    timeout = setTimeout(() => finish(null), 12000);
    timer = setInterval(async () => {
      try {
        const text = await w.webContents.executeJavaScript(
          '(document.body ? document.body.innerText : "") + " " + (document.documentElement ? document.documentElement.innerHTML.slice(0, 400000) : "")'
        );
        const email = findEmail(text);
        if (email) finish(email);
      } catch { /* page not ready yet */ }
    }, 900);
    w.loadURL(url).catch(() => {});
  });
}

const prettyName = (email) =>
  String(email).split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 40);

async function detectIdentity(providerId, ses) {
  let email = null;
  let name = null;
  if (providerId === 'google') {
    try {
      const res = await ses.fetch('https://accounts.google.com/ListAccounts?gpsia=1&source=ChromiumBrowser&json=standard', { credentials: 'include' });
      const text = await res.text();
      try {
        const entry = JSON.parse(text)?.[1]?.[0];
        if (entry) { name = typeof entry[2] === 'string' ? entry[2] : null; email = typeof entry[3] === 'string' ? entry[3] : null; }
      } catch { /* not JSON */ }
      if (!email || !email.includes('@')) email = findEmail(text);
    } catch { /* fall through */ }
    if (!email) email = await scrapeEmail(ses, 'https://myaccount.google.com/personal-info');
  } else if (providerId === 'microsoft') {
    email = await scrapeEmail(ses, 'https://account.microsoft.com/profile');
  } else if (providerId === 'yahoo') {
    email = await scrapeEmail(ses, 'https://login.yahoo.com/account/personalinfo');
  }
  if (email && !name) name = prettyName(email);
  return { email: email ? String(email).slice(0, 200) : null, name: name ? String(name).trim().slice(0, 60) : null };
}

// Tabs that were already open on the provider's sites (Gmail, YouTube, Outlook...) are reloaded so they show the new login.
function reloadProviderTabs(def) {
  const domains = def.cookieDomains.concat(def.cookieDomains.includes('google.com') ? ['youtube.com', 'gmail.com'] : []);
  for (const t of tabs.values()) {
    const wc = t.view.webContents;
    if (wc.isDestroyed()) continue;
    let host = '';
    try { host = new URL(wc.getURL()).hostname; } catch { continue; }
    if (domains.some((d) => host === d || host.endsWith('.' + d))) wc.reload();
  }
}

// Copies every cookie from one session to another (used to hand a finished sign-in to the profile).
async function copyCookies(from, to) {
  try {
    const all = await from.cookies.get({});
    await Promise.all(all.map(async (c) => {
      const host = String(c.domain).replace(/^\./, '');
      const details = {
        url: `http${c.secure ? 's' : ''}://${host}${c.path || '/'}`,
        name: c.name,
        value: c.value,
        path: c.path || '/',
        secure: !!c.secure,
        httpOnly: !!c.httpOnly,
        sameSite: c.sameSite
      };
      if (!c.hostOnly) details.domain = c.domain;
      if (c.expirationDate) details.expirationDate = c.expirationDate;
      try { await to.cookies.set(details); } catch { /* skip cookies that can't be copied */ }
    }));
  } catch { /* ignore */ }
}

async function discardSession(ses) {
  configuredSessions.delete(ses);
  try { await ses.clearStorageData(); await ses.clearCache(); } catch { /* ignore */ }
}

function runSignIn(providerId) {
  const def = AUTH[providerId];
  if (!def) return Promise.resolve({ ok: false, error: 'Unknown sign-in provider.' });
  if (authWin && !authWin.isDestroyed()) {
    authWin.focus();
    return Promise.resolve({ ok: false, error: 'A sign-in window is already open.' });
  }
  const profileSes = currentSession();
  setupSession(profileSes);
  // Every sign-in attempt runs in a brand-new, empty session. Leftovers from an earlier attempt (cookies, site data)
  // made Google call the browser "not secure" on later tries. On success the login is copied into the profile.
  const ses = session.fromPartition('dream-auth-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
  setupSession(ses);
  const finishOk = async (id) => {
    await copyCookies(ses, profileSes);
    await discardSession(ses);
    reloadProviderTabs(def);
    return { ok: true, provider: providerId, email: id.email, name: id.name };
  };

  return new Promise((resolve) => {
    let settled = false;
    const w = new BrowserWindow({
      parent: win || undefined,
      modal: !!win,
      width: 500,
      height: 740,
      title: `Sign in with ${def.label}`,
      icon: path.join(__dirname, 'build', 'icon.png'),
      autoHideMenuBar: true,
      backgroundColor: '#ffffff',
      webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, preload: PAGE_PATCH_PRELOAD }
    });
    authWin = w;
    w.setMenu(null);
    if (providerId === 'google') {
      googleAuthWcId = w.webContents.id;
      w.webContents.setUserAgent(FIREFOX_UA);
    }
    w.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https:\/\//i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });

    const check = async () => {
      if (settled || w.isDestroyed()) return;
      let host = '';
      try { host = new URL(w.webContents.getURL()).hostname; } catch { /* ignore */ }
      if (!host || def.loginHosts.includes(host)) return;
      if (!(await hasAuthCookie(ses, def))) return;
      if (settled || w.isDestroyed()) return;
      settled = true;
      w.hide();
      const id = await detectIdentity(providerId, ses);
      if (!w.isDestroyed()) w.destroy();
      authWin = null;
      googleAuthWcId = null;
      resolve(await finishOk(id));
    };
    w.webContents.on('did-navigate', check);
    w.webContents.on('did-navigate-in-page', check);
    w.webContents.on('did-finish-load', check);

    // Closed by the person: still counts as signed in if the login cookies exist.
    w.on('closed', async () => {
      authWin = null;
      googleAuthWcId = null;
      if (settled) return;
      settled = true;
      if (await hasAuthCookie(ses, def)) {
        const id = await detectIdentity(providerId, ses);
        resolve(await finishOk(id));
      } else {
        await discardSession(ses);
        resolve({ ok: false, canceled: true });
      }
    });

    w.loadURL(def.start).catch(() => {});
  });
}

// ---------------------------------------------------------------------------
// IPC from the shell UI
// ---------------------------------------------------------------------------
function setupIpc() {
  ipcMain.handle('store:load', (event) => (isTrusted(event) ? readStore() : null));

  on('store:save', (data) => {
    try {
      fs.mkdirSync(path.dirname(storePath), { recursive: true });
      fs.writeFileSync(storePath + '.tmp', JSON.stringify(data));
      fs.renameSync(storePath + '.tmp', storePath);
    } catch (err) {
      console.error('Could not save store:', err);
    }
  });

  on('tab:create', (url) => { if (typeof url === 'string') createTab(url, true); });
  on('tab:close', (id, nextId) => closeTab(id, nextId));
  on('tab:activate', (id) => activateTab(id));
  on('tab:navigate', (id, url) => {
    const tab = tabs.get(id);
    if (tab && typeof url === 'string') {
      tab.failedUrl = null;
      updateGoogleIdentity(tab.view.webContents, url);
      tab.view.webContents.loadURL(toLoadable(url)).catch(() => {});
    }
  });
  on('tab:back', (id) => tabs.get(id)?.view.webContents.navigationHistory.goBack());
  on('tab:forward', (id) => tabs.get(id)?.view.webContents.navigationHistory.goForward());
  on('tab:reload', (id) => { const t = tabs.get(id); if (t) reloadTab(t); });
  on('tab:devtools', (id) => tabs.get(id)?.view.webContents.openDevTools({ mode: 'detach' }));

  ipcMain.handle('tab:savePage', async (event, id) => {
    if (!isTrusted(event)) return false;
    const tab = tabs.get(id);
    if (!tab) return false;
    const wc = tab.view.webContents;
    const safeName = (wc.getTitle() || 'page').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80);
    const { filePath } = await dialog.showSaveDialog(win, {
      defaultPath: path.join(app.getPath('downloads'), safeName + '.html'),
      filters: [{ name: 'Web Page', extensions: ['html'] }]
    });
    if (!filePath) return false;
    await wc.savePage(filePath, 'HTMLComplete');
    return true;
  });

  ipcMain.handle('data:clear', async (event) => {
    if (!isTrusted(event)) return false;
    await currentSession().clearStorageData();
    await currentSession().clearCache();
    return true;
  });

  on('layout:bounds', (b) => {
    if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return;
    bounds = { x: Math.round(b.x), y: Math.round(b.y), width: Math.max(0, Math.round(b.width)), height: Math.max(0, Math.round(b.height)) };
    layout();
  });
  on('menu:show', (data) => {
    if (!data || typeof data.html !== 'string') return;
    showMenu({
      html: data.html.slice(0, 120000),
      bodyClass: String(data.bodyClass || '').slice(0, 300),
      anchorRight: Number.isFinite(data.anchorRight) ? Math.min(2000, Math.max(0, data.anchorRight)) : null,
      kind: data.kind === 'ext' ? 'ext' : 'menu',
      noAnim: !!data.noAnim
    });
  });
  on('menu:hide', () => hideMenu());

  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('update:status', (event) => (isTrusted(event) ? updateState : null));
  on('update:check', () => checkUpdates(true));
  on('update:install', () => {
    if (autoUpdater && updateState.state === 'ready') autoUpdater.quitAndInstall(true, true);
  });

  on('tab:toggleMute', (id) => {
    const t = tabs.get(id);
    if (!t) return;
    t.view.webContents.setAudioMuted(!t.view.webContents.isAudioMuted());
    sendUpdate(id);
  });
  // Right-click on a tab: the usual tab menu
  on('tab:menu', (d) => {
    if (!d || !tabs.has(d.id)) return;
    const tab = tabs.get(d.id);
    const wc = tab.view.webContents;
    const ask = (action) => () => sendToShell('tab:menuAction', { id: d.id, action });
    Menu.buildFromTemplate([
      { label: 'Reload tab', click: () => reloadTab(tab) },
      { label: wc.isAudioMuted() ? 'Unmute tab' : 'Mute tab', click: () => { wc.setAudioMuted(!wc.isAudioMuted()); sendUpdate(d.id); } },
      { label: d.pinned ? 'Unpin tab' : 'Pin tab', click: ask('pin') },
      { label: 'Duplicate tab', click: ask('duplicate') },
      { type: 'separator' },
      { label: 'Close tab', click: ask('close') },
      { label: 'Close other tabs', enabled: !!d.canCloseOthers, click: ask('closeOthers') },
      { label: 'Close tabs to the right', enabled: !!d.canCloseRight, click: ask('closeRight') }
    ]).popup({ window: win });
  });
  ipcMain.on('menu:action', (event, action) => {
    if (!menuView || event.sender !== menuView.webContents) return;
    // Switching or removing an extension keeps the panel open; everything else closes it.
    if (!/^ext-(on|off|remove|removeyes):/.test(String(action))) hideMenu();
    sendToShell('menu:action', String(action).slice(0, 60));
  });
  ipcMain.on('menu:close', (event) => {
    if (!menuView || event.sender !== menuView.webContents) return;
    hideMenu();
    sendToShell('menu:closed');
  });

  on('layout:overlay', async (hidden) => {
    const token = ++overlayToken;
    if (!hidden) {
      overlayHidden = false;
      layout();
      sendToShell('layout:snapshot', null);
      return;
    }
    // Take a picture of the page first, so it doesn't vanish when the view is hidden.
    let dataUrl = null;
    const tab = tabs.get(activeId);
    if (tab) {
      try {
        const img = await tab.view.webContents.capturePage();
        if (!img.isEmpty()) dataUrl = 'data:image/jpeg;base64,' + img.toJPEG(85).toString('base64');
      } catch { /* fall back to a plain hide */ }
    }
    if (token !== overlayToken) return; // menu was already closed again
    if (dataUrl) {
      pendingHideToken = token;
      sendToShell('layout:snapshot', dataUrl);
    } else {
      overlayHidden = true;
      layout();
    }
  });
  on('layout:snapshotShown', () => {
    if (pendingHideToken && pendingHideToken === overlayToken) {
      overlayHidden = true;
      layout();
    }
  });
  // ---- Import from other browsers ----
  let detectedBrowsers = [];
  ipcMain.handle('import:detect', (event) => {
    if (!isTrusted(event)) return [];
    try { detectedBrowsers = importer.detect(); } catch { detectedBrowsers = []; }
    return detectedBrowsers.map((b, id) => ({ id, label: b.label, kind: b.kind }));
  });
  ipcMain.handle('import:run', (event, id) => {
    if (!isTrusted(event)) return null;
    const entry = detectedBrowsers[id];
    if (!entry) return { error: 'Browser not found. Reopen this page and try again.' };
    try { return { ...importer.runImport(entry), label: entry.label }; } catch { return { error: 'Import failed.' }; }
  });
  ipcMain.handle('import:file', async (event) => {
    if (!isTrusted(event)) return null;
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Import bookmarks',
      properties: ['openFile'],
      filters: [{ name: 'Bookmarks file', extensions: ['html', 'htm'] }]
    });
    if (canceled || !filePaths[0]) return { canceled: true };
    try {
      if (fs.statSync(filePaths[0]).size > 30 * 1024 * 1024) return { error: 'That file is too large.' };
      const html = fs.readFileSync(filePaths[0], 'utf8');
      return { bookmarks: importer.parseBookmarksHtml(html), history: [], notes: [], label: path.basename(filePaths[0]) };
    } catch {
      return { error: 'Could not read that file.' };
    }
  });

  // ---- System & performance ----
  ipcMain.handle('sys:clearCache', async (event) => {
    if (!isTrusted(event)) return false;
    try { await currentSession().clearCache(); return true; } catch { return false; }
  });
  on('app:relaunch', () => { app.relaunch(); app.quit(); });

  // ---- Password vault (passwords are encrypted with the Windows account via safeStorage) ----
  const vaultPath = path.join(app.getPath('userData'), 'vault.json');
  const readVault = () => { try { return JSON.parse(fs.readFileSync(vaultPath, 'utf8')) || {}; } catch { return {}; } };
  const writeVault = (v) => {
    fs.mkdirSync(path.dirname(vaultPath), { recursive: true });
    fs.writeFileSync(vaultPath + '.tmp', JSON.stringify(v));
    fs.renameSync(vaultPath + '.tmp', vaultPath);
  };
  const okId = (s) => typeof s === 'string' && /^[\w-]{1,80}$/.test(s);
  const canEncrypt = () => { try { return safeStorage.isEncryptionAvailable(); } catch { return false; } };
  const decryptEntry = (e) => safeStorage.decryptString(Buffer.from(e.pass, 'base64'));
  let clipTimer = null;

  ipcMain.handle('vault:list', (event, profileId) => {
    if (!isTrusted(event) || !okId(profileId)) return { ok: false, items: [] };
    const items = (readVault()[profileId] || []).map((e) => ({ id: e.id, site: e.site, user: e.user, ts: e.ts }));
    return { ok: true, available: canEncrypt(), items };
  });
  ipcMain.handle('vault:add', (event, d) => {
    if (!isTrusted(event) || !d || !okId(d.profileId)) return { ok: false, error: 'Invalid request.' };
    const site = String(d.site || '').trim().slice(0, 200);
    const user = String(d.user || '').trim().slice(0, 200);
    const pass = String(d.pass || '').slice(0, 200);
    if (!site || !pass) return { ok: false, error: 'Type a website and a password.' };
    if (!canEncrypt()) return { ok: false, error: 'Encryption is not available on this PC, so nothing was saved.' };
    try {
      const vault = readVault();
      const list = vault[d.profileId] || [];
      list.unshift({ id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), site, user, ts: Date.now(),
        pass: safeStorage.encryptString(pass).toString('base64') });
      vault[d.profileId] = list.slice(0, 500);
      writeVault(vault);
      return { ok: true };
    } catch { return { ok: false, error: 'Could not save the login.' }; }
  });
  ipcMain.handle('vault:reveal', (event, d) => {
    if (!isTrusted(event) || !d || !okId(d.profileId) || !okId(d.id)) return null;
    const e = (readVault()[d.profileId] || []).find((x) => x.id === d.id);
    try { return e ? decryptEntry(e) : null; } catch { return null; }
  });
  ipcMain.handle('vault:copy', (event, d) => {
    if (!isTrusted(event) || !d || !okId(d.profileId) || !okId(d.id)) return false;
    const e = (readVault()[d.profileId] || []).find((x) => x.id === d.id);
    if (!e) return false;
    try {
      const text = d.what === 'user' ? e.user : decryptEntry(e);
      clipboard.writeText(text);
      if (d.what !== 'user') {
        clearTimeout(clipTimer);
        clipTimer = setTimeout(() => { try { if (clipboard.readText() === text) clipboard.clear(); } catch { /* ignore */ } }, 30000);
      }
      return true;
    } catch { return false; }
  });
  ipcMain.handle('vault:delete', (event, d) => {
    if (!isTrusted(event) || !d || !okId(d.profileId) || !okId(d.id)) return false;
    const vault = readVault();
    vault[d.profileId] = (vault[d.profileId] || []).filter((x) => x.id !== d.id);
    try { writeVault(vault); return true; } catch { return false; }
  });
  ipcMain.handle('vault:clear', (event, profileId) => {
    if (!isTrusted(event) || !okId(profileId)) return false;
    const vault = readVault();
    delete vault[profileId];
    try { writeVault(vault); return true; } catch { return false; }
  });

  // ---- Profiles & accounts ----
  ipcMain.handle('profile:switch', async (event, partition) => {
    if (!isTrusted(event) || !validPartition(partition)) return false;
    closeAllTabs();
    currentPartition = partition;
    setupSession(currentSession());
    await loadExtensionsFor(partition);
    return true;
  });
  ipcMain.handle('profile:delete', async (event, partition) => {
    if (!isTrusted(event) || !validPartition(partition) || partition === currentPartition) return false;
    try {
      const ses = sessionFor(partition);
      await ses.clearStorageData();
      await ses.clearCache();
    } catch { /* ignore */ }
    try { // remove this profile's extensions
      const store = readExtStore();
      (store[partition] || []).forEach((e) => fs.rmSync(e.dir, { recursive: true, force: true }));
      delete store[partition];
      writeExtStore(store);
    } catch { /* ignore */ }
    return true;
  });

  // ---- Extensions ----
  const extFail = (error) => ({ ok: false, error });
  ipcMain.handle('ext:list', (event) => (isTrusted(event) ? extList(currentPartition) : []));
  ipcMain.handle('ext:installStore', async (event, text) => {
    if (!isTrusted(event)) return extFail('Not allowed.');
    const found = String(text || '').match(/[a-p]{32}/);
    if (!found) return extFail('Paste the extension\'s Chrome Web Store link or its 32-letter ID.');
    return installStoreExtension(found[0]);
  });
  // The purple "Add to Dream" button that Dream puts on Chrome Web Store pages (see page-patch.js).
  ipcMain.handle('ext:installFromPage', async (event) => {
    let id = null;
    try {
      const u = new URL(event.senderFrame && event.senderFrame.url);
      const hit = u.hostname === 'chromewebstore.google.com' && u.pathname.match(/\/detail\/[^/]+\/([a-p]{32})/);
      id = hit ? hit[1] : null; // the ID comes from the page address itself, never from the message
    } catch { /* not a store page */ }
    if (!id) return extFail('Open an extension page on the Chrome Web Store first.');
    return installStoreExtension(id);
  });
  ipcMain.handle('ext:installFolder', async (event) => {
    if (!isTrusted(event)) return extFail('Not allowed.');
    if (!canUseExtensions(currentPartition)) return extFail('Guest sessions can\'t use extensions.');
    const r = await dialog.showOpenDialog(win, { title: 'Choose an unpacked extension folder', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
    if (!readManifest(r.filePaths[0])) return extFail('That folder has no manifest.json.');
    const uid = 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const dir = path.join(extRoot(), partKey(currentPartition), uid);
    try { fs.cpSync(r.filePaths[0], dir, { recursive: true }); } catch { return extFail('Could not copy the folder.'); }
    return registerExtension(currentPartition, dir, uid, 'folder', '');
  });
  ipcMain.handle('ext:toggle', async (event, uid, enabled) => {
    if (!isTrusted(event)) return false;
    const store = readExtStore();
    const entry = (store[currentPartition] || []).find((e) => e.uid === uid);
    if (!entry) return false;
    const key = currentPartition + '|' + entry.dir;
    try {
      if (enabled) {
        await loadExtEntry(currentPartition, entry);
      } else if (loadedExt.has(key)) {
        await extApi(currentSession()).removeExtension(loadedExt.get(key));
        loadedExt.delete(key);
      }
    } catch { return false; }
    entry.enabled = !!enabled;
    writeExtStore(store);
    return true;
  });
  ipcMain.handle('ext:remove', async (event, uid) => {
    if (!isTrusted(event)) return false;
    const store = readExtStore();
    const list = store[currentPartition] || [];
    const entry = list.find((e) => e.uid === uid);
    if (!entry) return false;
    const key = currentPartition + '|' + entry.dir;
    try { if (loadedExt.has(key)) await extApi(currentSession()).removeExtension(loadedExt.get(key)); } catch { /* ignore */ }
    loadedExt.delete(key);
    try { fs.rmSync(entry.dir, { recursive: true, force: true }); } catch { /* ignore */ }
    store[currentPartition] = list.filter((e) => e.uid !== uid);
    writeExtStore(store);
    return true;
  });
  ipcMain.handle('ext:open', (event, uid, what) => {
    if (!isTrusted(event)) return false;
    const entry = (readExtStore()[currentPartition] || []).find((e) => e.uid === uid);
    const id = entry && loadedExt.get(currentPartition + '|' + entry.dir);
    const mf = entry && readManifest(entry.dir);
    if (!id || !mf) return false;
    const action = mf.action || mf.browser_action || {};
    const page = what === 'popup' ? action.default_popup : ((mf.options_ui && mf.options_ui.page) || mf.options_page);
    if (!page || /^[a-z]+:/i.test(page) || page.includes('..')) return false;
    const url = `chrome-extension://${id}/${String(page).replace(/^\//, '')}`;
    if (what === 'popup') {
      const pw = new BrowserWindow({
        parent: win || undefined, width: 400, height: 600, autoHideMenuBar: true,
        title: String(localized(entry.dir, mf, mf.name) || 'Extension'),
        webPreferences: { session: currentSession(), contextIsolation: true, nodeIntegration: false }
      });
      pw.setMenu(null);
      pw.loadURL(url).catch(() => {});
    } else {
      createTab(url, true);
    }
    return true;
  });
  ipcMain.handle('auth:signin', (event, provider) => (isTrusted(event) ? runSignIn(provider) : null));
  ipcMain.handle('auth:signout', async (event, provider) => {
    if (!isTrusted(event)) return false;
    await clearProviderCookies(currentSession(), provider);
    return true;
  });

  on('shell:ready', () => { if (win && !win.isVisible()) win.show(); });

  on('settings:apply', (s) => {
    if (!s) return;
    settings.blockTrackers = !!s.blockTrackers;
    settings.sendDnt = !!s.sendDnt;
    settings.energySaver = !!s.energySaver;
    settings.blockPasskeys = s.blockPasskeys !== false; // used by pages opened from now on
    if (settings.energySaver) {
      for (const t of tabs.values()) { if (!t.view.webContents.isDestroyed()) t.view.webContents.setBackgroundThrottling(true); }
    }
    if (Number.isFinite(Number(s.pageZoom))) {
      const level = zoomLevelFor(s.pageZoom);
      if (Math.abs(level - settings.zoomLevel) > 0.001) {
        settings.zoomLevel = level;
        for (const t of tabs.values()) { if (!t.view.webContents.isDestroyed()) t.view.webContents.setZoomLevel(level); }
      }
    }
    if (Array.isArray(s.pinned)) {
      const next = sanitizePinned(s.pinned);
      if (JSON.stringify(next) !== JSON.stringify(pinned)) {
        pinned = next;
        refreshHomeTabs();
      }
    }
    if (isValidSearchTemplate(s.searchUrl)) settings.searchUrl = s.searchUrl.trim();
    if (HOME_BG[s.theme] && s.theme !== settings.theme) {
      settings.theme = s.theme;
      applyNativeTheme();
      applyTopBarTheme(); // window buttons follow the new theme (this must run after the theme is updated)
      // Re-theme any start pages that are already open.
      for (const t of tabs.values()) {
        const wc = t.view.webContents;
        if (wc.isDestroyed() || !isHome(wc.getURL())) continue;
        t.view.setBackgroundColor(homeBg());
        wc.executeJavaScript(`document.documentElement.dataset.theme = ${JSON.stringify(themeKey())}`).catch(() => {});
      }
    }
    if (typeof s.language === 'string' && s.language !== settings.language) {
      settings.language = s.language;
      applyLanguage(s.language);
    }
  });

  on('shell:showInFolder', (p) => { if (typeof p === 'string' && fs.existsSync(p)) shell.showItemInFolder(p); });
  on('shell:defaultApps', () => {
    if (process.platform === 'win32') shell.openExternal('ms-settings:defaultapps');
  });
  on('app:quit', () => app.quit());
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------
app.whenReady().then(() => {
  app.setAppUserModelId('com.dream.browser');
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  ipcMain.on('dream:blockPasskeys', (event) => { event.returnValue = !!settings.blockPasskeys; });
  initUserAgent();
  setupSession(currentSession());
  loadExtensionsFor(currentPartition).catch(() => {});
  setupIpc();
  createWindow();
  initUpdater();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => app.quit());
