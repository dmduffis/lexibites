// public/background.js
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === "CAPTION_UPDATE") {
    // could store/forward, or just acknowledge
    sendResponse({ ok: true });
  }
});
