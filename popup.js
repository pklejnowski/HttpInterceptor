/* popup.js — UI zarządzania regułami. Zapis do chrome.storage.local. */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  let rules = [];
  let editingId = null; // null = nowa reguła

  // ---------- storage ----------

  function loadState(cb) {
    chrome.storage.local.get(["rules", "globalEnabled"], (data) => {
      rules = Array.isArray(data.rules) ? data.rules : [];
      $("globalEnabled").checked = data.globalEnabled !== false;
      cb && cb();
    });
  }

  function saveRules() {
    chrome.storage.local.set({ rules: rules });
  }

  // ---------- konwersja tekst <-> struktura ----------

  function parseQuery(text) {
    const out = [];
    text.split(/\r?\n/).forEach((raw) => {
      const line = raw.trim();
      if (!line) return;
      if (line[0] === "-") {
        out.push({ op: "remove", key: line.slice(1).trim() });
      } else {
        const i = line.indexOf("=");
        if (i === -1) out.push({ op: "set", key: line, value: "" });
        else out.push({ op: "set", key: line.slice(0, i).trim(), value: line.slice(i + 1) });
      }
    });
    return out.filter((q) => q.key);
  }

  function queryToText(arr) {
    if (!Array.isArray(arr)) return "";
    return arr
      .map((q) => (q.op === "remove" ? "-" + q.key : q.key + "=" + (q.value == null ? "" : q.value)))
      .join("\n");
  }

  function parseHeaders(text) {
    const out = [];
    text.split(/\r?\n/).forEach((raw) => {
      const line = raw.trim();
      if (!line) return;
      if (line[0] === "-") {
        out.push({ op: "remove", key: line.slice(1).trim() });
      } else {
        const i = line.indexOf(":");
        if (i === -1) return;
        out.push({ op: "set", key: line.slice(0, i).trim(), value: line.slice(i + 1).trim() });
      }
    });
    return out.filter((h) => h.key);
  }

  function headersToText(arr) {
    if (!Array.isArray(arr)) return "";
    return arr
      .map((h) => (h.op === "remove" ? "-" + h.key : h.key + ": " + (h.value == null ? "" : h.value)))
      .join("\n");
  }

  // ---------- widok listy ----------

  function showList() {
    $("editView").classList.add("hidden");
    $("listView").classList.remove("hidden");
    renderList();
  }

  function renderList() {
    const box = $("rulesList");
    box.innerHTML = "";
    $("emptyState").classList.toggle("hidden", rules.length > 0);

    rules.forEach((r) => {
      const el = document.createElement("div");
      el.className = "rule";

      const head = document.createElement("div");
      head.className = "rule-head";

      const sw = document.createElement("label");
      sw.className = "switch small";
      sw.title = "Włącz/wyłącz regułę";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = r.enabled !== false;
      cb.addEventListener("change", () => {
        r.enabled = cb.checked;
        saveRules();
      });
      const sl = document.createElement("span");
      sl.className = "slider";
      sw.appendChild(cb);
      sw.appendChild(sl);

      const name = document.createElement("div");
      name.className = "rule-name";
      name.textContent = r.name || "(bez nazwy)";

      const actions = document.createElement("div");
      actions.className = "rule-actions";
      const edit = document.createElement("button");
      edit.className = "icon-btn";
      edit.textContent = "Edytuj";
      edit.addEventListener("click", () => openEditor(r.id));
      const del = document.createElement("button");
      del.className = "icon-btn del";
      del.textContent = "Usuń";
      del.addEventListener("click", () => {
        rules = rules.filter((x) => x.id !== r.id);
        saveRules();
        renderList();
      });
      actions.appendChild(edit);
      actions.appendChild(del);

      head.appendChild(sw);
      head.appendChild(name);
      head.appendChild(actions);

      const url = document.createElement("div");
      url.className = "rule-url";
      url.textContent = (r.matchType === "regex" ? "/" + r.urlPattern + "/" : r.urlPattern) || "(brak wzorca)";

      const meta = document.createElement("div");
      meta.className = "rule-meta";
      if (r.interactive) {
        const tag = document.createElement("span");
        tag.className = "tag interactive";
        tag.textContent = "interaktywny";
        meta.appendChild(tag);
      }
      const tags = [];
      tags.push(r.methods && r.methods.length ? r.methods.join(",") : "ALL");
      if (r.queryParams && r.queryParams.length) tags.push("query:" + r.queryParams.length);
      if (r.headers && r.headers.length) tags.push("headers:" + r.headers.length);
      if (r.bodyMode && r.bodyMode !== "none") tags.push("body:" + r.bodyMode);
      if (r.respStatus && String(r.respStatus).trim()) tags.push("resp:" + r.respStatus);
      if (r.respMode && r.respMode !== "none") tags.push("resp-body:" + r.respMode);
      if (r.respHeaders && r.respHeaders.length) tags.push("resp-hdr:" + r.respHeaders.length);
      if (r.respInteractive) tags.push("resp-edit");
      tags.forEach((t) => {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = t;
        meta.appendChild(tag);
      });

      el.appendChild(head);
      el.appendChild(url);
      el.appendChild(meta);
      box.appendChild(el);
    });
  }

  // ---------- edytor ----------

  function openEditor(id) {
    editingId = id || null;
    const r = rules.find((x) => x.id === id) || {};

    $("f-name").value = r.name || "";
    $("f-pattern").value = r.urlPattern || "";
    $("f-matchtype").value = r.matchType === "regex" ? "regex" : "substring";
    $("f-interactive").checked = !!r.interactive;

    const methods = r.methods || [];
    Array.from($("f-methods").querySelectorAll("input")).forEach((cb) => {
      cb.checked = methods.map((m) => m.toUpperCase()).includes(cb.value);
    });

    $("f-query").value = queryToText(r.queryParams);
    $("f-headers").value = headersToText(r.headers);

    $("f-bodymode").value = r.bodyMode || "none";
    const bodyText = r.bodyMode === "replace" ? r.bodyReplace : r.bodyMode === "merge" ? r.bodyMerge : "";
    $("f-body").value = bodyText || "";
    updateBodyUI();

    // --- Response ---
    $("f-respstatus").value = r.respStatus || "";
    $("f-respmode").value = r.respMode || "none";
    const respBodyText = r.respMode === "replace" ? r.respReplace : r.respMode === "merge" ? r.respMerge : "";
    $("f-respbody").value = respBodyText || "";
    $("f-respheaders").value = headersToText(r.respHeaders);
    $("f-respinteractive").checked = !!r.respInteractive;
    updateRespBodyUI();
    // rozwiń sekcję Response, jeśli reguła coś w niej ustawia
    const hasResp =
      (r.respStatus && String(r.respStatus).trim()) ||
      (r.respMode && r.respMode !== "none") ||
      (r.respHeaders && r.respHeaders.length) ||
      r.respInteractive;
    document.querySelector("details.collapse").open = !!hasResp;

    $("listView").classList.add("hidden");
    $("editView").classList.remove("hidden");
    $("f-name").focus();
  }

  function updateBodyUI() {
    const mode = $("f-bodymode").value;
    const ta = $("f-body");
    const hint = $("body-hint");
    if (mode === "none") {
      ta.classList.add("hidden");
      hint.textContent = "";
    } else if (mode === "merge") {
      ta.classList.remove("hidden");
      ta.placeholder = '{ "role": "admin", "active": true }';
      hint.textContent = "Podaj obiekt JSON — jego pola nadpiszą/uzupełnią istniejące body (działa dla body w formacie JSON).";
    } else {
      ta.classList.remove("hidden");
      ta.placeholder = 'Dowolny tekst, np. { "email": "test@test.pl" }';
      hint.textContent = "Cały tekst zastąpi oryginalne body 1:1.";
    }
  }

  function updateRespBodyUI() {
    const mode = $("f-respmode").value;
    const ta = $("f-respbody");
    const hint = $("respbody-hint");
    if (mode === "none") {
      ta.classList.add("hidden");
      hint.textContent = "";
    } else if (mode === "merge") {
      ta.classList.remove("hidden");
      ta.placeholder = '{ "ok": true }';
      hint.textContent = "Obiekt JSON scalany z odpowiedzią (dla odpowiedzi w formacie JSON).";
    } else {
      ta.classList.remove("hidden");
      ta.placeholder = 'Cała treść odpowiedzi, np. { "error": "test" }';
      hint.textContent = "Cały tekst zastąpi treść odpowiedzi 1:1.";
    }
  }

  function collectRule() {
    const name = $("f-name").value.trim();
    const urlPattern = $("f-pattern").value.trim();
    if (!urlPattern) {
      alert("Podaj wzorzec URL — bez niego reguła nie ma czego dopasować.");
      return null;
    }
    const matchType = $("f-matchtype").value;
    if (matchType === "regex") {
      try {
        new RegExp(urlPattern);
      } catch (e) {
        alert("Niepoprawne wyrażenie regularne: " + e.message);
        return null;
      }
    }

    const methods = Array.from($("f-methods").querySelectorAll("input"))
      .filter((cb) => cb.checked)
      .map((cb) => cb.value);

    const bodyMode = $("f-bodymode").value;
    const bodyText = $("f-body").value;
    if (bodyMode === "merge" && bodyText.trim()) {
      try {
        JSON.parse(bodyText);
      } catch (e) {
        alert("Body do scalenia musi być poprawnym JSON: " + e.message);
        return null;
      }
    }

    const respMode = $("f-respmode").value;
    const respBodyText = $("f-respbody").value;
    if (respMode === "merge" && respBodyText.trim()) {
      try {
        JSON.parse(respBodyText);
      } catch (e) {
        alert("Body odpowiedzi do scalenia musi być poprawnym JSON: " + e.message);
        return null;
      }
    }
    const respStatus = $("f-respstatus").value.trim();
    if (respStatus && !/^\d{3}$/.test(respStatus)) {
      alert("Status HTTP powinien być trzycyfrowy, np. 200, 404, 500.");
      return null;
    }

    return {
      id: editingId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())),
      enabled: editingId ? (rules.find((x) => x.id === editingId) || {}).enabled !== false : true,
      name: name || urlPattern,
      urlPattern: urlPattern,
      matchType: matchType,
      interactive: $("f-interactive").checked,
      methods: methods,
      queryParams: parseQuery($("f-query").value),
      headers: parseHeaders($("f-headers").value),
      bodyMode: bodyMode,
      bodyReplace: bodyMode === "replace" ? bodyText : "",
      bodyMerge: bodyMode === "merge" ? bodyText : "",
      respStatus: respStatus,
      respMode: respMode,
      respReplace: respMode === "replace" ? respBodyText : "",
      respMerge: respMode === "merge" ? respBodyText : "",
      respHeaders: parseHeaders($("f-respheaders").value),
      respInteractive: $("f-respinteractive").checked,
    };
  }

  function saveRule() {
    const rule = collectRule();
    if (!rule) return;
    const idx = rules.findIndex((x) => x.id === rule.id);
    if (idx === -1) rules.push(rule);
    else rules[idx] = rule;
    saveRules();
    showList();
  }

  // Czyści wszystkie modyfikacje w formularzu, zostawiając nazwę, wzorzec URL
  // i typ dopasowania. Nie zapisuje — zmiana wchodzi dopiero po „Zapisz".
  function clearRule() {
    $("f-matchtype").value = "substring";
    Array.from($("f-methods").querySelectorAll("input")).forEach((cb) => (cb.checked = false));
    $("f-interactive").checked = false;
    $("f-query").value = "";
    $("f-headers").value = "";
    $("f-bodymode").value = "none";
    $("f-body").value = "";
    updateBodyUI();

    $("f-respstatus").value = "";
    $("f-respmode").value = "none";
    $("f-respbody").value = "";
    $("f-respheaders").value = "";
    $("f-respinteractive").checked = false;
    updateRespBodyUI();

    $("f-name").focus();
  }

  // ---------- init ----------

  document.addEventListener("DOMContentLoaded", () => {
    loadState(renderList);

    // Tryb pełnej karty (bez limitu 600 px popupu)
    const isFull = new URLSearchParams(location.search).get("full") === "1";
    if (isFull) {
      document.body.classList.add("full");
      document.title = "Request Modifier — konfiguracja";
      $("openTab").style.display = "none";
      $("openWindow").style.display = "none";
    } else {
      $("openTab").addEventListener("click", () => {
        chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?full=1") });
      });
      $("openWindow").addEventListener("click", () => {
        chrome.windows.create({
          url: chrome.runtime.getURL("popup.html?full=1"),
          type: "popup",
          width: 700,
          height: 860,
        });
      });
    }

    $("globalEnabled").addEventListener("change", () => {
      chrome.storage.local.set({ globalEnabled: $("globalEnabled").checked });
    });
    $("addRuleBtn").addEventListener("click", () => openEditor(null));
    $("cancelBtn").addEventListener("click", showList);
    $("clearBtn").addEventListener("click", clearRule);
    $("saveBtn").addEventListener("click", saveRule);
    $("f-bodymode").addEventListener("change", updateBodyUI);
    $("f-respmode").addEventListener("change", updateRespBodyUI);
  });
})();
