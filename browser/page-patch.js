// Runs inside every page before the page's own scripts (sandboxed preload).
// When "Block passkey prompts" is on, tell the page that no built-in passkey authenticator is available,
// so sign-in pages use the password instead of opening the Windows Security "Choose a passkey" window.
const { webFrame, ipcRenderer } = require('electron');

try {
  if (ipcRenderer.sendSync('dream:blockPasskeys')) {
    webFrame.executeJavaScript(
      '(function(){try{if(window.PublicKeyCredential){' +
        'var f=function(){return Promise.resolve(false);};' +
        'try{PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable=f;}catch(e){}' +
        'try{PublicKeyCredential.isConditionalMediationAvailable=f;}catch(e){}' +
      '}}catch(e){}})();'
    );
  }
} catch (e) { /* never break a page */ }

// Chrome Web Store pages: show a purple "Add to Dream" button on an extension's page.
// (The store's own "Add to Chrome" button only works inside Google Chrome.)
try {
  if (location.hostname === 'chromewebstore.google.com') {
    let btn = null;
    const idFromUrl = () => { const m = location.pathname.match(/\/detail\/[^/]+\/([a-p]{32})/); return m ? m[1] : null; };
    const ensure = () => {
      const id = idFromUrl();
      if (!id) { if (btn) { btn.remove(); btn = null; } return; }
      if (btn && btn.isConnected && btn.dataset.id === id) return;
      if (btn) btn.remove();
      btn = document.createElement('button');
      btn.dataset.id = id;
      btn.textContent = 'Add to Dream';
      btn.style.cssText = 'position:fixed;right:24px;bottom:24px;z-index:2147483647;padding:13px 22px;border:none;border-radius:999px;' +
        'font:600 15px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#fff;cursor:pointer;' +
        'background:linear-gradient(135deg,#7c5cff,#4f8cff);box-shadow:0 10px 28px rgba(124,92,255,.5);';
      btn.addEventListener('click', async () => {
        if (btn.dataset.busy) return;
        btn.dataset.busy = '1';
        const original = 'Add to Dream';
        btn.textContent = 'Installing…';
        let res;
        try { res = await ipcRenderer.invoke('ext:installFromPage'); } catch (e) { res = { ok: false, error: 'Installation failed.' }; }
        btn.textContent = res && res.ok ? 'Added ✓  Reload your pages' : String((res && res.error) || 'Installation failed.').slice(0, 90);
        setTimeout(() => { if (btn) { btn.textContent = original; delete btn.dataset.busy; } }, 5000);
      });
      document.documentElement.appendChild(btn);
    };
    window.addEventListener('DOMContentLoaded', () => { ensure(); setInterval(ensure, 800); });
  }
} catch (e) { /* never break a page */ }
