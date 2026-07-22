/*
 * bridge.js  —  content script w świecie ISOLATED (ma dostęp do chrome.storage).
 * Czyta reguły ze storage i przekazuje je do interceptor.js (świat MAIN)
 * przez CustomEvent. Reaguje też na zmiany reguł w popupie na żywo.
 */
(function () {
  "use strict";

  function push(data) {
    const payload = JSON.stringify({
      rules: (data && data.rules) || [],
      enabled: !data || data.globalEnabled !== false,
    });
    window.dispatchEvent(new CustomEvent("__REQMOD_RULES__", { detail: payload }));
  }

  function load() {
    try {
      chrome.storage.local.get(["rules", "globalEnabled"], function (data) {
        push(data || {});
      });
    } catch (_) {
      /* kontekst rozszerzenia niedostępny */
    }
  }

  load();

  try {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== "local") return;
      if (changes.rules || changes.globalEnabled) load();
    });
  } catch (_) {}
})();
