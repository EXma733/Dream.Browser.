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
