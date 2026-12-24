# Dream Browser (v2.2.0)

Source files for the Dream Browser desktop app (Windows x64).

## Included Files

* `main.js`, `preload.js`, `renderer.js`, `importer.js`, `page-patch.js`
* `menu.html`, `menu.js`, `menu-preload.js`, `start.html`, `index.html`
* `package.json`, `package-lock.json`

## Prerequisites

* **Node.js (LTS):** Download and install from [nodejs.org](https://nodejs.org/) (this includes `npm`).
* *Note:* Electron is listed in `package.json` and installs automatically during setup—no separate download needed.

## Run from Source

Open a terminal inside the `browser/` folder and run:

1. `npm install`
2. `npm start`

## Build Windows Installer (`.exe`)

To package the desktop installer locally into `dist/`:

1. `npm install`
2. `npm run dist`
