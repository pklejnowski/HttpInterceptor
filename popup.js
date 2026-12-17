/* popup.js — UI zarządzania regułami. Zapis do chrome.storage.local. */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const t = (key, params) => I18N.t(key, params);
  let rules = [];
  let editingId = null; // null = nowa reguła

  // ---------- storage ----------

  function loadState(cb) {
    chrome.storage.local.get(["rules", "globalEnabled", "lang"], (data) => {
      rules = Array.isArray(data.rules) ? data.rules : [];
      $("globalEnabled").checked = data.globalEnabled !== false;
      applyLang(data.lang || I18N.DEFAULT_LANG);
      cb && cb();
    });
  }

  // ---------- language ----------

  // Translates static text, then redraws what is built in code (list, editor state).
  function applyLang(lang) {
    I18N.setLang(lang);
    $("langSelect").value = I18N.lang;
    if (document.body.classList.contains("full")) document.title = t("app.fullTitle");
    renderList();
    if (!$("editView").classList.contains("hidden")) {
      refreshEditor();
      revalidateShownErrors();
    }
  }

  // error texts already on screen are re-created in the new language
  function revalidateShownErrors() {
    if ($("pattern-err").textContent) setError("pattern", "pattern-err", patternError());
    if ($("status-err").textContent) setError("status", "status-err", statusError());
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
      sw.title = t("list.ruleToggle");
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
      name.textContent = r.name || t("list.noName");

      const actions = document.createElement("div");
      actions.className = "rule-actions";
      const edit = document.createElement("button");
      edit.className = "icon-btn";
      edit.textContent = t("list.edit");
      edit.addEventListener("click", () => openEditor(r.id));
      const del = document.createElement("button");
      del.className = "icon-btn del";
      del.textContent = t("list.delete");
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
      url.textContent = (r.matchType === "regex" ? "/" + r.urlPattern + "/" : r.urlPattern) || t("list.noPattern");

      const meta = document.createElement("div");
      meta.className = "rule-meta";
      if (r.interactive) {
        const tag = document.createElement("span");
        tag.className = "tag interactive";
        tag.textContent = t("tag.interactive");
        meta.appendChild(tag);
      }
      const tags = [];
      tags.push(r.methods && r.methods.length ? r.methods.join(" ") : t("tag.allMethods"));
      if (r.queryParams && r.queryParams.length) tags.push(t("tag.query", { n: r.queryParams.length }));
      if (r.headers && r.headers.length) tags.push(t("tag.headers", { n: r.headers.length }));
      if (r.bodyMode === "merge") tags.push(t("tag.bodyMerge"));
      if (r.bodyMode === "replace") tags.push(t("tag.bodyReplace"));
      if (r.respStatus && String(r.respStatus).trim()) tags.push(t("tag.respStatus", { s: r.respStatus }));
      if (r.respMode === "merge") tags.push(t("tag.respBodyMerge"));
      if (r.respMode === "replace") tags.push(t("tag.respBodyReplace"));
      if (r.respHeaders && r.respHeaders.length) tags.push(t("tag.respHeaders", { n: r.respHeaders.length }));
      if (r.respInteractive) tags.push(t("tag.respEdit"));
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

  function getRadio(name) {
    const el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }
  function setRadio(name, value) {
    Array.from(document.querySelectorAll('input[name="' + name + '"]')).forEach((el) => {
      el.checked = el.value === value;
    });
  }
  function methodInputs() {
    return Array.from($("f-methods").querySelectorAll("input"));
  }
  function updateMethodsUI() {
    $("methods-all").classList.toggle("on", !methodInputs().some((cb) => cb.checked));
  }

  function countLines(text) {
    return text.split(/\r?\n/).filter((l) => l.trim()).length;
  }
  function updateCounts() {
    const req =
      ($("f-interactive").checked ? 1 : 0) +
      countLines($("f-query").value) +
      countLines($("f-headers").value) +
      (getRadio("bodymode") !== "none" ? 1 : 0);
    const resp =
      ($("f-respinteractive").checked ? 1 : 0) +
      ($("f-respstatus").value.trim() ? 1 : 0) +
      countLines($("f-respheaders").value) +
      (getRadio("respmode") !== "none" ? 1 : 0);
    [["req-count", req], ["resp-count", resp]].forEach(([id, n]) => {
      $(id).textContent = I18N.changes(n);
      $(id).classList.toggle("on", n > 0);
    });
  }

  // ---- inline errors ----
  function setError(field, errId, message) {
    const box = document.querySelector('[data-field="' + field + '"]');
    if (box) box.classList.toggle("invalid", !!message);
    if (errId) $(errId).textContent = message || "";
  }
  function clearErrors() {
    document.querySelectorAll(".field.invalid").forEach((el) => el.classList.remove("invalid"));
    document.querySelectorAll(".err").forEach((el) => (el.textContent = ""));
  }
  function focusError(el) {
    const section = el.closest("details");
    if (section) section.open = true;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.focus();
  }

  // ---- URL pattern ----
  function patternError() {
    const value = $("f-pattern").value.trim();
    if (!value) return t("err.noPattern");
    if (getRadio("matchtype") === "regex") {
      try {
        new RegExp(value);
      } catch (e) {
        return t("err.badRegex", { m: e.message });
      }
    }
    return "";
  }
  function updatePatternUI(validate) {
    const regex = getRadio("matchtype") === "regex";
    $("f-pattern").placeholder = t(regex ? "f.urlPhRegex" : "f.urlPh");
    $("pattern-help").textContent = t(regex ? "f.urlHelpRegex" : "f.urlHelp");
    // while typing, show only regex errors (an empty field is reported on save)
    if (validate) {
      const err = $("f-pattern").value.trim() ? patternError() : "";
      setError("pattern", "pattern-err", err);
    }
  }

  // ---- JSON body fields (request and response share the same UI) ----
  const BODY_UI = {
    req: {
      mode: "bodymode",
      ta: "f-body",
      box: "body-box",
      hint: "body-hint",
      state: "body-state",
      format: "body-format",
      field: "body",
      merge: { hint: "body.mergeHint", ph: '{ "role": "admin", "active": true }' },
      replace: { hint: "body.replaceHint", ph: "body.replacePh" },
    },
    resp: {
      mode: "respmode",
      ta: "f-respbody",
      box: "respbody-box",
      hint: "respbody-hint",
      state: "respbody-state",
      format: "respbody-format",
      field: "respbody",
      merge: { hint: "resp.mergeHint", ph: '{ "ok": true }' },
      replace: { hint: "resp.replaceHint", ph: '{ "error": "test" }' },
    },
  };

  function jsonCheck(text) {
    if (!text.trim()) return { empty: true };
    try {
      const value = JSON.parse(text);
      return { ok: true, value: value };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  }

  function updateBodyBox(key) {
    const ui = BODY_UI[key];
    const mode = getRadio(ui.mode);
    $(ui.box).classList.toggle("hidden", mode === "none");
    if (mode === "none") {
      setError(ui.field, null, "");
      return;
    }
    const text = $(ui.ta).value;
    const conf = ui[mode];
    $(ui.hint).textContent = t(conf.hint);
    $(ui.ta).placeholder = conf.ph.charAt(0) === "{" ? conf.ph : t(conf.ph);

    const res = jsonCheck(text);
    const state = $(ui.state);
    let bad = false;
    if (res.empty) {
      state.textContent = "";
      state.className = "json-state";
    } else if (res.ok) {
      const notObject = mode === "merge" && (res.value === null || typeof res.value !== "object" || Array.isArray(res.value));
      bad = notObject;
      state.textContent = t(notObject ? "json.needObject" : "json.ok");
      state.className = "json-state " + (notObject ? "bad" : "ok");
    } else {
      // replace accepts any text, so invalid JSON is only a note there
      bad = mode === "merge";
      state.textContent = mode === "merge" ? t("json.error", { m: res.message }) : t("json.plainText");
      state.className = "json-state" + (mode === "merge" ? " bad" : "");
    }
    $(ui.format).disabled = !res.ok;
    document.querySelector('[data-field="' + ui.field + '"]').classList.toggle("invalid", bad);
  }

  function formatBody(key) {
    const ui = BODY_UI[key];
    const res = jsonCheck($(ui.ta).value);
    if (!res.ok) return;
    $(ui.ta).value = JSON.stringify(res.value, null, 2);
    updateBodyBox(key);
  }

  function bodyError(key) {
    const ui = BODY_UI[key];
    if (getRadio(ui.mode) !== "merge") return "";
    const res = jsonCheck($(ui.ta).value);
    if (res.empty) return "";
    if (!res.ok) return t("err.mergeJson", { m: res.message });
    if (res.value === null || typeof res.value !== "object" || Array.isArray(res.value)) {
      return t("err.mergeObject");
    }
    return "";
  }

  // ---- status ----
  function statusError() {
    const s = $("f-respstatus").value.trim();
    return s && !/^\d{3}$/.test(s) ? t("err.status") : "";
  }
  function updateStatusUI() {
    const s = $("f-respstatus").value.trim();
    document.querySelectorAll("[data-status]").forEach((b) => b.classList.toggle("on", b.dataset.status === s));
    setError("status", "status-err", statusError());
  }

  function refreshEditor() {
    updatePatternUI(false);
    updateMethodsUI();
    updateBodyBox("req");
    updateBodyBox("resp");
    updateStatusUI();
    updateCounts();
  }

  function openEditor(id) {
    editingId = id || null;
    const r = rules.find((x) => x.id === id) || {};
    clearErrors();

    $("f-name").value = r.name || "";
    $("f-pattern").value = r.urlPattern || "";
    setRadio("matchtype", r.matchType === "regex" ? "regex" : "substring");
    $("f-interactive").checked = !!r.interactive;

    const methods = (r.methods || []).map((m) => String(m).toUpperCase());
    methodInputs().forEach((cb) => (cb.checked = methods.includes(cb.value)));

    $("f-query").value = queryToText(r.queryParams);
    $("f-headers").value = headersToText(r.headers);

    setRadio("bodymode", r.bodyMode || "none");
    const bodyText = r.bodyMode === "replace" ? r.bodyReplace : r.bodyMode === "merge" ? r.bodyMerge : "";
    $("f-body").value = bodyText || "";

    // --- Response ---
    $("f-respstatus").value = r.respStatus || "";
    setRadio("respmode", r.respMode || "none");
    const respBodyText = r.respMode === "replace" ? r.respReplace : r.respMode === "merge" ? r.respMerge : "";
    $("f-respbody").value = respBodyText || "";
    $("f-respheaders").value = headersToText(r.respHeaders);
    $("f-respinteractive").checked = !!r.respInteractive;

    refreshEditor();
    // sections start collapsed and open only when the rule changes something there
    const hasReq =
      r.interactive ||
      (r.queryParams && r.queryParams.length) ||
      (r.headers && r.headers.length) ||
      (r.bodyMode && r.bodyMode !== "none");
    $("req-section").open = !!hasReq;
    const hasResp =
      (r.respStatus && String(r.respStatus).trim()) ||
      (r.respMode && r.respMode !== "none") ||
      (r.respHeaders && r.respHeaders.length) ||
      r.respInteractive;
    $("resp-section").open = !!hasResp;

    $("listView").classList.add("hidden");
    $("editView").classList.remove("hidden");
    window.scrollTo(0, 0);
    (id ? $("f-name") : $("f-pattern")).focus();
  }

  function collectRule() {
    clearErrors();
    // validate everything first, then focus the first problem
    const problems = [];
    const pErr = patternError();
    if (pErr) {
      setError("pattern", "pattern-err", pErr);
      problems.push($("f-pattern"));
    }
    const bErr = bodyError("req");
    if (bErr) {
      updateBodyBox("req");
      $("body-state").textContent = bErr;
      $("body-state").className = "json-state bad";
      problems.push($("f-body"));
    }
    const sErr = statusError();
    if (sErr) {
      setError("status", "status-err", sErr);
      problems.push($("f-respstatus"));
    }
    const rErr = bodyError("resp");
    if (rErr) {
      updateBodyBox("resp");
      $("respbody-state").textContent = rErr;
      $("respbody-state").className = "json-state bad";
      problems.push($("f-respbody"));
    }
    if (problems.length) {
      focusError(problems[0]);
      return null;
    }

    const name = $("f-name").value.trim();
    const urlPattern = $("f-pattern").value.trim();
    const bodyMode = getRadio("bodymode") || "none";
    const bodyText = $("f-body").value;
    const respMode = getRadio("respmode") || "none";
    const respBodyText = $("f-respbody").value;

    return {
      id: editingId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())),
      enabled: editingId ? (rules.find((x) => x.id === editingId) || {}).enabled !== false : true,
      name: name || urlPattern,
      urlPattern: urlPattern,
      matchType: getRadio("matchtype") || "substring",
      interactive: $("f-interactive").checked,
      methods: methodInputs()
        .filter((cb) => cb.checked)
        .map((cb) => cb.value),
      queryParams: parseQuery($("f-query").value),
      headers: parseHeaders($("f-headers").value),
      bodyMode: bodyMode,
      bodyReplace: bodyMode === "replace" ? bodyText : "",
      bodyMerge: bodyMode === "merge" ? bodyText : "",
      respStatus: $("f-respstatus").value.trim(),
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
    methodInputs().forEach((cb) => (cb.checked = false));
    $("f-interactive").checked = false;
    $("f-query").value = "";
    $("f-headers").value = "";
    setRadio("bodymode", "none");
    $("f-body").value = "";

    $("f-respstatus").value = "";
    setRadio("respmode", "none");
    $("f-respbody").value = "";
    $("f-respheaders").value = "";
    $("f-respinteractive").checked = false;

    clearErrors();
    refreshEditor();
    $("f-name").focus();
  }

  function bindEditor() {
    document.querySelectorAll('input[name="matchtype"]').forEach((el) =>
      el.addEventListener("change", () => updatePatternUI(true))
    );
    $("f-pattern").addEventListener("input", () => updatePatternUI(true));

    $("methods-all").addEventListener("click", () => {
      methodInputs().forEach((cb) => (cb.checked = false));
      updateMethodsUI();
    });
    methodInputs().forEach((cb) => cb.addEventListener("change", updateMethodsUI));

    Object.keys(BODY_UI).forEach((key) => {
      const ui = BODY_UI[key];
      document.querySelectorAll('input[name="' + ui.mode + '"]').forEach((el) =>
        el.addEventListener("change", () => {
          updateBodyBox(key);
          updateCounts();
        })
      );
      $(ui.ta).addEventListener("input", () => updateBodyBox(key));
      $(ui.format).addEventListener("click", () => formatBody(key));
    });

    $("f-respstatus").addEventListener("input", updateStatusUI);
    document.querySelectorAll("[data-status]").forEach((b) =>
      b.addEventListener("click", () => {
        const same = $("f-respstatus").value.trim() === b.dataset.status;
        $("f-respstatus").value = same ? "" : b.dataset.status; // second click clears
        updateStatusUI();
        updateCounts();
      })
    );

    ["f-interactive", "f-respinteractive"].forEach((id) => $(id).addEventListener("change", updateCounts));
    ["f-query", "f-headers", "f-respheaders", "f-respstatus"].forEach((id) => $(id).addEventListener("input", updateCounts));

    // Ctrl/Cmd+Enter saves
    $("editView").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        saveRule();
      }
    });
  }

  // ---------- init ----------

  document.addEventListener("DOMContentLoaded", () => {
    I18N.apply(); // default language until the saved one loads
    loadState(renderList);

    // Tryb pełnej karty (bez limitu 600 px popupu)
    const isFull = new URLSearchParams(location.search).get("full") === "1";
    if (isFull) {
      document.body.classList.add("full");
      document.title = t("app.fullTitle");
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

    // one option per language, named in that language
    I18N.LANGUAGES.forEach((l) => {
      const opt = document.createElement("option");
      opt.value = l.code;
      opt.textContent = l.name;
      $("langSelect").appendChild(opt);
    });
    $("langSelect").value = I18N.lang;
    $("langSelect").addEventListener("change", () => {
      const value = $("langSelect").value;
      applyLang(value);
      chrome.storage.local.set({ lang: value });
    });
    // keep an open popup and a full tab in the same language
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && changes.lang && changes.lang.newValue !== I18N.lang) applyLang(changes.lang.newValue);
      });
    } catch (_) {}

    $("globalEnabled").addEventListener("change", () => {
      chrome.storage.local.set({ globalEnabled: $("globalEnabled").checked });
    });
    $("addRuleBtn").addEventListener("click", () => openEditor(null));
    $("cancelBtn").addEventListener("click", showList);
    $("clearBtn").addEventListener("click", clearRule);
    $("saveBtn").addEventListener("click", saveRule);
    bindEditor();
  });
})();
