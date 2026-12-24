// Reads bookmarks and history from other browsers installed on this PC.
// Passwords and cookies are NOT imported: other browsers encrypt them with
// keys that only that browser (or Windows account) can use.

const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_HISTORY = 500;
const CHROME_EPOCH_OFFSET_MS = 11644473600000; // 1601-01-01 -> 1970-01-01

const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
const isWeb = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);

function localAppData() {
  return process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
}
function roamingAppData() {
  return process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
}

const CHROMIUM_BROWSERS = [
  { name: 'Google Chrome', dir: () => path.join(localAppData(), 'Google', 'Chrome', 'User Data') },
  { name: 'Microsoft Edge', dir: () => path.join(localAppData(), 'Microsoft', 'Edge', 'User Data') },
  { name: 'Brave', dir: () => path.join(localAppData(), 'BraveSoftware', 'Brave-Browser', 'User Data') },
  { name: 'Vivaldi', dir: () => path.join(localAppData(), 'Vivaldi', 'User Data') },
  { name: 'Chromium', dir: () => path.join(localAppData(), 'Chromium', 'User Data') },
  { name: 'Opera', dir: () => path.join(roamingAppData(), 'Opera Software', 'Opera Stable'), flat: true },
  { name: 'Opera GX', dir: () => path.join(roamingAppData(), 'Opera Software', 'Opera GX Stable'), flat: true }
];

// ---------------------------------------------------------------------------
// Detection
// ---------------------------------------------------------------------------
function detect() {
  const found = [];

  for (const b of CHROMIUM_BROWSERS) {
    let base;
    try { base = b.dir(); } catch { continue; }
    if (!exists(base)) continue;

    let profiles = [''];
    if (!b.flat) {
      try {
        profiles = fs.readdirSync(base).filter((n) => n === 'Default' || /^Profile \d+$/.test(n));
      } catch { profiles = []; }
    }

    for (const p of profiles) {
      const dir = path.join(base, p);
      if (!exists(path.join(dir, 'Bookmarks')) && !exists(path.join(dir, 'History'))) continue;
      const suffix = p && p !== 'Default' ? ` (${p})` : '';
      found.push({ kind: 'chromium', name: b.name, label: b.name + suffix, dir });
    }
  }

  const ffRoot = path.join(roamingAppData(), 'Mozilla', 'Firefox', 'Profiles');
  if (exists(ffRoot)) {
    try {
      for (const n of fs.readdirSync(ffRoot)) {
        const dir = path.join(ffRoot, n);
        if (!exists(path.join(dir, 'places.sqlite'))) continue;
        const profileName = n.includes('.') ? n.split('.').slice(1).join('.') : n;
        found.push({ kind: 'firefox', name: 'Firefox', label: `Firefox (${profileName})`, dir });
      }
    } catch { /* ignore */ }
  }

  return found;
}

// ---------------------------------------------------------------------------
// Bookmarks
// ---------------------------------------------------------------------------
function walkChromiumNode(node, out) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'url' && isWeb(node.url)) {
    out.push({ title: String(node.name || node.url), url: node.url });
  }
  if (Array.isArray(node.children)) node.children.forEach((c) => walkChromiumNode(c, out));
}

function parseChromiumBookmarks(jsonText) {
  const data = JSON.parse(jsonText);
  const out = [];
  const roots = data && data.roots ? data.roots : {};
  Object.values(roots).forEach((root) => walkChromiumNode(root, out));
  return out;
}

function decodeEntities(s) {
  return s
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/gi, '&');
}

// Netscape bookmark file - every browser can export this ("bookmarks.html").
function parseBookmarksHtml(html) {
  const out = [];
  const re = /<A\s[^>]*?HREF\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/A>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const url = decodeEntities(m[1]).trim();
    if (!isWeb(url)) continue;
    const title = decodeEntities(m[2].replace(/<[^>]*>/g, '')).trim();
    out.push({ title: title || url, url });
  }
  return out;
}

// ---------------------------------------------------------------------------
// SQLite helpers (History / places.sqlite)
// ---------------------------------------------------------------------------
function openCopiedDb(sourceFile, extraSuffixes = []) {
  let DatabaseSync;
  try {
    ({ DatabaseSync } = require('node:sqlite'));
  } catch {
    const err = new Error('This version of Dream cannot read browser databases.');
    err.code = 'NO_SQLITE';
    throw err;
  }

  // Browsers keep their database open, so work on a private copy.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dream-import-'));
  const copy = path.join(tmpDir, 'db.sqlite');
  try {
    fs.copyFileSync(sourceFile, copy);
  } catch (e) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    const err = new Error('The file is in use. Close that browser completely and try again.');
    err.code = 'LOCKED';
    throw err;
  }
  for (const suffix of extraSuffixes) {
    try { fs.copyFileSync(sourceFile + suffix, copy + suffix); } catch { /* optional */ }
  }

  const db = new DatabaseSync(copy);
  return {
    db,
    close() {
      try { db.close(); } catch { /* ignore */ }
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  };
}

function chromiumHistory(dir) {
  const file = path.join(dir, 'History');
  if (!exists(file)) return [];
  const h = openCopiedDb(file);
  try {
    const rows = h.db
      // Chrome's raw timestamps (~1.3e16) are too big for JS numbers, so convert in SQL.
      .prepare(
        `SELECT url, title, (last_visit_time / 1000) - ${CHROME_EPOCH_OFFSET_MS} AS ts
         FROM urls WHERE hidden = 0 ORDER BY last_visit_time DESC LIMIT ?`
      )
      .all(MAX_HISTORY);
    return rows
      .filter((r) => isWeb(r.url))
      .map((r) => ({ title: r.title || r.url, url: r.url, ts: Number(r.ts) }));
  } finally {
    h.close();
  }
}

function firefoxData(dir) {
  const file = path.join(dir, 'places.sqlite');
  const h = openCopiedDb(file, ['-wal']);
  try {
    const bookmarks = h.db
      .prepare(
        `SELECT p.url AS url, COALESCE(NULLIF(b.title, ''), p.title, p.url) AS title
         FROM moz_bookmarks b JOIN moz_places p ON b.fk = p.id
         WHERE b.type = 1 AND p.url LIKE 'http%'`
      )
      .all()
      .filter((r) => isWeb(r.url))
      .map((r) => ({ title: String(r.title), url: r.url }));

    const history = h.db
      .prepare(
        `SELECT url, title, last_visit_date / 1000 AS ts FROM moz_places
         WHERE last_visit_date IS NOT NULL AND hidden = 0 AND url LIKE 'http%'
         ORDER BY last_visit_date DESC LIMIT ?`
      )
      .all(MAX_HISTORY)
      .map((r) => ({ title: r.title || r.url, url: r.url, ts: Number(r.ts) }));

    return { bookmarks, history };
  } finally {
    h.close();
  }
}

// ---------------------------------------------------------------------------
// Public: run an import for one detected browser profile
// ---------------------------------------------------------------------------
function runImport(entry) {
  const result = { bookmarks: [], history: [], notes: [] };

  if (entry.kind === 'chromium') {
    const bmFile = path.join(entry.dir, 'Bookmarks');
    if (exists(bmFile)) {
      try {
        result.bookmarks = parseChromiumBookmarks(fs.readFileSync(bmFile, 'utf8'));
      } catch {
        result.notes.push('Could not read bookmarks.');
      }
    }
    try {
      result.history = chromiumHistory(entry.dir);
    } catch (e) {
      result.notes.push(e.code === 'LOCKED' || e.code === 'NO_SQLITE' ? 'History: ' + e.message : 'Could not read history.');
    }
  } else if (entry.kind === 'firefox') {
    try {
      const d = firefoxData(entry.dir);
      result.bookmarks = d.bookmarks;
      result.history = d.history;
    } catch (e) {
      result.notes.push(e.code === 'LOCKED' || e.code === 'NO_SQLITE' ? e.message : 'Could not read Firefox data.');
    }
  }

  return result;
}

module.exports = {
  detect,
  runImport,
  parseChromiumBookmarks,
  parseBookmarksHtml,
  chromiumHistory,
  firefoxData
};
