const { contextBridge, ipcRenderer } = require('electron');

const EVENTS = new Set([
  'tab:created', 'tab:activated', 'tab:update', 'tab:navigated',
  'status', 'shortcut', 'download:update', 'layout:snapshot', 'pinned:request', 'privacy:blocked', 'menu:action', 'menu:closed', 'tab:menuAction', 'update:status'
]);

const send = (channel, ...args) => ipcRenderer.send(channel, ...args);
const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('browserAPI', {
  info: {
    platform: process.platform,
    arch: process.arch,
    versions: {
      chrome: process.versions.chrome,
      electron: process.versions.electron,
      node: process.versions.node,
      v8: process.versions.v8
    }
  },
  loadStore: () => invoke('store:load'),
  saveStore: (data) => send('store:save', data),

  createTab: (url) => send('tab:create', url),
  closeTab: (id, nextId) => send('tab:close', id, nextId),
  activateTab: (id) => send('tab:activate', id),
  navigate: (id, url) => send('tab:navigate', id, url),
  goBack: (id) => send('tab:back', id),
  goForward: (id) => send('tab:forward', id),
  reload: (id) => send('tab:reload', id),
  openDevTools: (id) => send('tab:devtools', id),
  savePage: (id) => invoke('tab:savePage', id),
  clearBrowsingData: () => invoke('data:clear'),

  clearCache: () => invoke('sys:clearCache'),
  relaunch: () => send('app:relaunch'),

  vaultList: (profileId) => invoke('vault:list', profileId),
  vaultAdd: (d) => invoke('vault:add', d),
  vaultReveal: (d) => invoke('vault:reveal', d),
  vaultCopy: (d) => invoke('vault:copy', d),
  vaultDelete: (d) => invoke('vault:delete', d),
  vaultClear: (profileId) => invoke('vault:clear', profileId),

  appVersion: () => invoke('app:version'),
  updateStatus: () => invoke('update:status'),
  updateCheck: () => send('update:check'),
  updateInstall: () => send('update:install'),

  tabMenu: (d) => send('tab:menu', d),
  tabToggleMute: (id) => send('tab:toggleMute', id),

  menuShow: (data) => send('menu:show', data),
  menuHide: () => send('menu:hide'),

  extList: () => invoke('ext:list'),
  extInstallStore: (text) => invoke('ext:installStore', text),
  extInstallFolder: () => invoke('ext:installFolder'),
  extToggle: (uid, on) => invoke('ext:toggle', uid, on),
  extRemove: (uid) => invoke('ext:remove', uid),
  extOpen: (uid, what) => invoke('ext:open', uid, what),

  switchProfile: (partition) => invoke('profile:switch', partition),
  deleteProfile: (partition) => invoke('profile:delete', partition),
  authSignIn: (provider) => invoke('auth:signin', provider),
  authSignOut: (provider) => invoke('auth:signout', provider),

  importDetect: () => invoke('import:detect'),
  importRun: (id) => invoke('import:run', id),
  importFile: () => invoke('import:file'),

  setBounds: (b) => send('layout:bounds', b),
  setOverlay: (hidden) => send('layout:overlay', !!hidden),
  snapshotShown: () => send('layout:snapshotShown'),
  shellReady: () => send('shell:ready'),
  applySettings: (s) => send('settings:apply', s),

  showInFolder: (p) => send('shell:showInFolder', p),
  openDefaultApps: () => send('shell:defaultApps'),
  quit: () => send('app:quit'),

  on: (channel, callback) => {
    if (!EVENTS.has(channel)) return;
    ipcRenderer.on(channel, (_event, ...args) => callback(...args));
  }
});
