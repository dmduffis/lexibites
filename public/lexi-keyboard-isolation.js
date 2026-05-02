/**
 * Runs at document_start so we register before most page shortcut handlers.
 * When focus is inside the Lexi shadow UI, stopImmediatePropagation on
 * window/document capture so YouTube/Netflix player shortcuts (k, j, l, f, …)
 * do not run — the event still propagates to the focused element below.
 */
(function () {
  var HOST_ID = "lexi-react-mount";

  function eventFromLexiUi(e) {
    try {
      var path = e.composedPath();
      for (var i = 0; i < path.length; i++) {
        var n = path[i];
        if (!n || typeof n !== "object") continue;
        if (n.nodeType === 1 && n.id === HOST_ID) return true;
      }
      var ae = document.activeElement;
      if (ae && ae.getRootNode) {
        var root = ae.getRootNode();
        if (root && root.nodeType === 11 && root.host && root.host.id === HOST_ID) {
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  /**
   * Enter in the Lexi chat composer: the focused node inside an open shadow root is
   * often exposed as shadowRoot.activeElement, not e.target on window/document — so
   * React’s textarea listeners miss Enter and the browser inserts a newline.
   * Runs here (document_start, capture) before page shortcuts; preventDefault + bridge.
   */
  function lexComposerEnterBridge(e) {
    if (e.key !== "Enter" && e.code !== "Enter" && e.code !== "NumpadEnter") return;
    if (e.shiftKey) return;
    if (!eventFromLexiUi(e)) return;
    if (e.isComposing || e.keyCode === 229) return;

    var host = document.getElementById(HOST_ID);
    var t = host && host.shadowRoot ? host.shadowRoot.activeElement : null;
    if (!t || t.tagName !== "TEXTAREA") return;
    if (!t.closest || !t.closest(".lexi-input-row")) return;
    if (t.disabled) {
      e.preventDefault();
      return;
    }
    var text = (t.value || "").trim();
    e.preventDefault();
    if (!text) return;

    document.dispatchEvent(
      new CustomEvent("lexi:chat-send", {
        bubbles: true,
        composed: true,
        detail: { text: text },
      }),
    );
  }

  window.addEventListener("keydown", lexComposerEnterBridge, true);

  function isolate(e) {
    if (!eventFromLexiUi(e)) return;
    e.stopImmediatePropagation();
  }

  window.addEventListener("keydown", isolate, true);
  window.addEventListener("keyup", isolate, true);
  document.addEventListener("keydown", isolate, true);
  document.addEventListener("keyup", isolate, true);
})();
