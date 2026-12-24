# How Dream updates itself

Dream checks for a newer version a few seconds after it starts and then every 4 hours. If it finds one it downloads
it quietly. When it is ready, a purple "Update ready - restart" row appears in the account menu (and a dot on the
account button). It also installs by itself when you close Dream. You can check by hand in
Help & About -> Updates (or Settings -> About).

## One-time setup (you, the publisher)

1. Make a free account on github.com and create a **public** repository, for example `dream-browser`.
2. Open `package.json` and change this part to your own GitHub name and repository:

       "publish": [ { "provider": "github", "owner": "YOUR-GITHUB-USERNAME", "repo": "dream-browser" } ]

3. Build the installer as usual (`npm install`, then `npm run dist`).
4. Send that first installer to your friends once. Their old versions cannot update themselves, because the updater
   only exists from this version on. After they install it, they never have to reinstall by hand again.

## Every time you make a new version

1. In `package.json` raise `"version"` (for example `2.2.0` -> `2.3.0`). It must be higher every time.
2. Run `npm run dist`. In the `dist` folder you get three files:
   - `Dream-Setup-2.3.0.exe`
   - `Dream-Setup-2.3.0.exe.blockmap`
   - `latest.yml`
3. On GitHub open your repository -> **Releases** -> **Draft a new release**.
   Tag: `v2.3.0` (same number as the version). Drag in **all three files**, then press **Publish release**.
4. Done. Everyone who has Dream gets the update within a few hours (or right away with "Check for updates").

## Notes

- Updates only work in the installed Dream, not with `npm start`.
- Not using GitHub? Put the same three files in any web folder and use
  `"publish": [ { "provider": "generic", "url": "https://your-site.com/dream-updates/" } ]` instead.
- Windows may still show the "protected your PC" screen for the very first install, because the installer is not
  code-signed. Updates that Dream installs itself do not show it.
