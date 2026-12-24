# Dream

Dream - your own browser, running real web pages on Chromium.

## Run it
1. Install Node.js (LTS) from nodejs.org
2. In this folder, open a terminal and run:

    npm install
    npm start

## What is real now
- Tabs load real websites (each tab is a separate Chromium view)
- Address bar: URLs, localhost, and searches (DuckDuckGo)
- Back / forward / reload / home, page titles and favicons
- Bookmarks (star button or Ctrl+D), history, downloads - all saved to disk, separately for each profile
- Profiles: every profile has its own history, bookmarks, downloads, settings, start-page sites and website logins (separate Chromium session). Switch, add, rename, delete, or browse as a temporary guest
- Sign in with Google, Microsoft or Yahoo (their real login page opens inside the active profile), or save another email address. The provider logo replaces the normal account icon
- The start page (browser://home) has no pre-pinned sites: add your own with the + tile, remove with the x on a tile
- Downloads go to your Downloads folder; click a finished one to show it
- Settings are saved: homepage, language, theme (Dark/Midnight/Light), tracker blocking
- Choose your search engine (presets, or type your own link with %s)
- Import bookmarks and history from Chrome, Edge, Brave, Opera, Vivaldi, Firefox, or a bookmarks .html file
- Right-click menu, DevTools (F12), zoom, Save Page As, Clear Browsing Data

## Shortcuts
Ctrl+T new tab, Ctrl+W close tab, Ctrl+L address bar, Ctrl+R / F5 reload,
Alt+Left / Alt+Right back / forward, Ctrl+D bookmark, Ctrl+J downloads,
Ctrl+H history, Ctrl+Shift+B bookmarks, Ctrl+Tab / Ctrl+Shift+Tab switch tabs, Ctrl +/-/0 zoom, F12 DevTools

## Still simulated (not real yet)
- Extensions list, Passwords toggle, Task Manager

## Files
- importer.js  reads bookmarks/history from other browsers
- main.js      window, tabs, downloads, shortcuts, saving data
- preload.js   safe bridge between the UI and main.js
- index.html   your shell design (CSS unchanged apart from small additions)
- renderer.js  the UI logic
- start.html   the new-tab page
Saved data lives in %APPDATA%\Dream\store.json (all profiles) and the profile sessions next to it
- build/       logo (icon.png / icon.ico) and installer artwork

## Build the installer
    npm install
    npm run dist
The installer appears in the dist folder.

## Updates
Dream updates itself (see UPDATES.md for how to publish a new version).
