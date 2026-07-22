/*
 * interceptor.js  —  działa w świecie MAIN strony (kontekst window aplikacji).
 * Nadpisuje window.fetch oraz XMLHttpRequest, aby modyfikować wychodzące
 * requesty ORAZ przychodzące odpowiedzi zgodnie z regułami z bridge.js.
 *
 * Request — tryb statyczny lub interaktywny (okno edycji przed wysłaniem).
 * Response — tryb statyczny (status/nagłówki/body) oraz interaktywny.
 *   fetch: budujemy nowy obiekt Response. XHR statycznie: cieniowanie getterów
 *   (responseText / response / status). XHR interaktywnie: wstrzymujemy dostawę
 *   zdarzeń zakończenia, pokazujemy okno edycji i re-emitujemy je po zatwierdzeniu.
 *
 * Reguły trafiają tu przez CustomEvent "__REQMOD_RULES__" (detail = JSON string).
 */
(function () {
  "use strict";

  if (window.__REQMOD_INSTALLED__) return;
  window.__REQMOD_INSTALLED__ = true;

  const STATE = { rules: [], enabled: true };

  window.addEventListener("__REQMOD_RULES__", function (e) {
    try {
      const data = JSON.parse(e.detail);
      STATE.rules = Array.isArray(data.rules) ? data.rules : [];
      STATE.enabled = data.enabled !== false;
    } catch (_) {}
  });

  // ---------- dopasowanie ----------

  function methodMatches(rule, method) {
    if (!rule.methods || rule.methods.length === 0) return true;
    const m = String(method || "GET").toUpperCase();
    return rule.methods.map((x) => String(x).toUpperCase()).includes(m);
  }

  function urlMatches(rule, url) {
    if (!rule.urlPattern) return false;
    if (rule.matchType === "regex") {
      try {
        return new RegExp(rule.urlPattern).test(url);
      } catch (_) {
        return false;
      }
    }
    return url.indexOf(rule.urlPattern) !== -1;
  }

  function matchingRules(url, method) {
    if (!STATE.enabled) return [];
    return STATE.rules.filter(
      (r) => r && r.enabled !== false && urlMatches(r, url) && methodMatches(r, method)
    );
  }

  function hasBodyMod(rule) {
    return rule.bodyMode && rule.bodyMode !== "none";
  }
  function isInteractive(rule) {
    return !!rule.interactive;
  }
  function hasRespMod(rule) {
    return (
      (rule.respMode && rule.respMode !== "none") ||
      (rule.respStatus && String(rule.respStatus).trim() !== "") ||
      (Array.isArray(rule.respHeaders) && rule.respHeaders.length > 0) ||
      !!rule.respInteractive
    );
  }
  function respStatusOf(rules) {
    let s = 0;
    for (const r of rules) {
      if (r.respStatus != null && String(r.respStatus).trim() !== "") {
        const v = parseInt(r.respStatus, 10);
        if (v) s = v;
      }
    }
    return s;
  }

  // ---------- modyfikatory ----------

  function applyQuery(urlObj, rule) {
    if (!Array.isArray(rule.queryParams)) return;
    for (const q of rule.queryParams) {
      if (!q || !q.key) continue;
      if (q.op === "remove") urlObj.searchParams.delete(q.key);
      else urlObj.searchParams.set(q.key, q.value == null ? "" : String(q.value));
    }
  }

  function applyHeaders(headers, list) {
    if (!Array.isArray(list)) return;
    for (const h of list) {
      if (!h || !h.key) continue;
      try {
        if (h.op === "remove") headers.delete(h.key);
        else headers.set(h.key, h.value == null ? "" : String(h.value));
      } catch (_) {}
    }
  }

  // scala/zastępuje string body wg trybu
  function transformBody(body, mode, mergeStr, replaceStr) {
    if (!mode || mode === "none") return body;
    if (mode === "replace") return replaceStr == null ? "" : String(replaceStr);
    if (mode === "merge") {
      let base = {};
      if (typeof body === "string" && body.trim()) {
        try {
          base = JSON.parse(body);
        } catch (_) {
          base = {};
        }
      }
      let patch = {};
      try {
        patch = typeof mergeStr === "string" ? JSON.parse(mergeStr || "{}") : mergeStr || {};
      } catch (_) {
        patch = {};
      }
      if (base && typeof base === "object" && !Array.isArray(base)) {
        return JSON.stringify(Object.assign({}, base, patch));
      }
      return JSON.stringify(patch);
    }
    return body;
  }
  const applyReqBody = (body, r) => transformBody(body, r.bodyMode, r.bodyMerge, r.bodyReplace);
  const applyRespBodyText = (body, r) => transformBody(body, r.respMode, r.respMerge, r.respReplace);

  function transformRespObject(obj, rules) {
    let out = obj;
    for (const r of rules) {
      if (r.respMode === "replace") {
        try {
          out = JSON.parse(r.respReplace == null ? "null" : String(r.respReplace));
        } catch (_) {
          out = r.respReplace;
        }
      } else if (r.respMode === "merge") {
        let patch = {};
        try {
          patch = JSON.parse(r.respMerge || "{}");
        } catch (_) {}
        out = out && typeof out === "object" && !Array.isArray(out) ? Object.assign({}, out, patch) : patch;
      }
    }
    return out;
  }

  function baseUrl() {
    try {
      return document.baseURI || location.href;
    } catch (_) {
      return location.href;
    }
  }
  function hasBody(method) {
    const m = String(method || "GET").toUpperCase();
    return m !== "GET" && m !== "HEAD";
  }

  function headersToText(headers) {
    const lines = [];
    try {
      headers.forEach((value, key) => lines.push(key + ": " + value));
    } catch (_) {}
    return lines.join("\n");
  }
  function parseHeaderPairs(text) {
    const out = [];
    String(text || "")
      .split(/\r?\n/)
      .forEach((raw) => {
        const line = raw.trim();
        if (!line || line[0] === "-") return;
        const i = line.indexOf(":");
        if (i === -1) return;
        out.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
      });
    return out;
  }
  function pairsToHeaders(pairs) {
    const h = new Headers();
    for (const p of pairs) {
      try {
        h.set(p[0], p[1] == null ? "" : String(p[1]));
      } catch (_) {}
    }
    return h;
  }

  function buildFetchInit(isReq, input, init, method, headers) {
    let fi;
    if (isReq) {
      fi = {
        method: method,
        headers: headers,
        credentials: (init && init.credentials) || input.credentials,
        mode: (init && init.mode) || input.mode,
        cache: (init && init.cache) || input.cache,
        redirect: (init && init.redirect) || input.redirect,
        referrer: (init && init.referrer) || input.referrer,
        referrerPolicy: (init && init.referrerPolicy) || input.referrerPolicy,
        integrity: (init && init.integrity) || input.integrity,
        keepalive: (init && init.keepalive) || input.keepalive,
        signal: (init && init.signal) || input.signal,
      };
    } else {
      fi = Object.assign({}, init, { method: method, headers: headers });
    }
    if (fi.mode === "navigate") delete fi.mode;
    return fi;
  }

  // ============================================================
  //  Okno edycji (Shadow DOM) — request i response
  // ============================================================

  const MODAL_STYLE =
    "<style>" +
    ":host{ all: initial; }" +
    '*{ box-sizing:border-box; font-family:-apple-system,"Segoe UI",Roboto,sans-serif; }' +
    ".backdrop{ position:fixed; inset:0; background:rgba(0,0,0,.45); z-index:2147483647; display:flex; align-items:center; justify-content:center; }" +
    ".modal{ width:min(640px,94vw); max-height:92vh; overflow:auto; background:#1e232b; color:#e6e8eb; border:1px solid #3a424d; border-radius:12px; box-shadow:0 12px 48px rgba(0,0,0,.5); padding:16px 18px; }" +
    ".hd{ display:flex; align-items:center; gap:8px; margin-bottom:12px; }" +
    ".badge{ font:700 11px/1 monospace; background:#2563eb; color:#fff; padding:4px 7px; border-radius:5px; white-space:nowrap; }" +
    ".badge.resp{ background:#7c3aed; }" +
    ".hd h2{ font-size:14px; margin:0; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }" +
    ".hd .name{ color:#9aa2ad; font-size:12px; font-weight:400; }" +
    "label{ display:block; font-size:12px; font-weight:600; margin:12px 0 4px; }" +
    "input,textarea{ width:100%; background:#141821; color:#e6e8eb; border:1px solid #3a424d; border-radius:7px; padding:8px 9px; font:12px/1.5 ui-monospace,\"Cascadia Code\",monospace; }" +
    "input:focus,textarea:focus{ outline:none; border-color:#3b82f6; box-shadow:0 0 0 3px rgba(59,130,246,.22); }" +
    "textarea{ resize:vertical; }" +
    "textarea.url{ white-space:pre-wrap; overflow-wrap:anywhere; word-break:break-all; }" +
    ".note{ color:#f0b429; font-size:11px; margin-top:4px; }" +
    ".actions{ display:flex; justify-content:flex-end; gap:8px; margin-top:16px; flex-wrap:wrap; }" +
    "button{ font:600 13px/1 inherit; border-radius:7px; padding:9px 14px; cursor:pointer; border:1px solid #3a424d; background:#262b33; color:#e6e8eb; }" +
    "button:hover{ filter:brightness(1.12); }" +
    "button.send{ background:#16a34a; border-color:#16a34a; color:#fff; }" +
    "button.block{ background:#3a2323; border-color:#7a2f2f; color:#ff9b9b; }" +
    ".hint{ color:#6b7280; font-size:11px; font-weight:400; }" +
    "</style>";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  let uiLock = Promise.resolve(); // kolejkuje okna, gdy leci wiele requestów naraz
  function showModal(opts) {
    const task = () => renderModal(opts);
    const p = uiLock.then(task, task);
    uiLock = p.catch(() => {});
    return p;
  }

  function renderModal(opts) {
    return new Promise((resolve) => {
      const isResp = opts.mode === "response";
      const buttons = isResp
        ? [
            { a: "original", l: "Przekaż oryginał", c: "" },
            { a: "send", l: "Przekaż ▸", c: "send" },
          ]
        : [
            { a: "block", l: "Zablokuj", c: "block" },
            { a: "original", l: "Wyślij oryginał", c: "" },
            { a: "send", l: "Wyślij ▸", c: "send" },
          ];
      const btnHtml = buttons.map((b) => '<button class="' + b.c + '" data-a="' + b.a + '">' + b.l + "</button>").join("");

      const host = document.createElement("div");
      host.style.cssText = "all: initial;";
      const root = host.attachShadow({ mode: "open" });
      root.innerHTML =
        MODAL_STYLE +
        '<div class="backdrop"><div class="modal" role="dialog" aria-modal="true">' +
        '<div class="hd"><span class="badge' +
        (isResp ? " resp" : "") +
        '">' +
        esc(opts.badge) +
        '</span><h2>Request Modifier <span class="name">' +
        esc(opts.title ? "· " + opts.title : "") +
        "</span></h2></div>" +
        "<label>" +
        esc(opts.primaryLabel) +
        "</label>" +
        (isResp
          ? '<input id="rm-primary" type="text" spellcheck="false" />'
          : '<textarea id="rm-primary" class="url" rows="3" spellcheck="false"></textarea>') +
        '<label>Nagłówki <span class="hint">— Nazwa: wartość, po jednej na linię</span></label>' +
        '<textarea id="rm-headers" rows="7" spellcheck="false"></textarea>' +
        "<label>Body</label>" +
        '<textarea id="rm-body" rows="7" spellcheck="false"></textarea>' +
        '<div class="note" id="rm-note"></div>' +
        '<div class="actions">' +
        btnHtml +
        "</div>" +
        "</div></div>";

      const primaryInput = root.getElementById("rm-primary");
      const headersTa = root.getElementById("rm-headers");
      const bodyTa = root.getElementById("rm-body");
      primaryInput.value = opts.primaryValue || "";
      headersTa.value = opts.headersText || "";
      bodyTa.value = opts.body || "";
      if (!opts.bodyEditable) {
        bodyTa.value = "(body nie jest tekstem — nieedytowalne)";
        bodyTa.setAttribute("disabled", "disabled");
        root.getElementById("rm-note").textContent = "To body (np. FormData/Blob) zostanie przekazane bez zmian.";
      }

      (document.body || document.documentElement).appendChild(host);

      function finish(action) {
        // dla URL (request) usuń przypadkowe znaki nowej linii z zawijanego pola
        const primaryVal = isResp ? primaryInput.value : primaryInput.value.replace(/[\r\n]+/g, "").trim();
        const result = {
          action: action,
          primary: primaryVal,
          headers: headersTa.value,
          body: opts.bodyEditable ? bodyTa.value : null,
        };
        try {
          host.remove();
        } catch (_) {}
        resolve(result);
      }

      Array.prototype.forEach.call(root.querySelectorAll("button[data-a]"), (b) => {
        b.addEventListener("click", () => finish(b.getAttribute("data-a")));
      });
      host.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          finish("original");
        }
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          finish("send");
        }
      });
      setTimeout(() => {
        try {
          primaryInput.focus();
        } catch (_) {}
      }, 0);
    });
  }

  // ============================================================
  //  Przetwarzanie odpowiedzi (fetch)
  // ============================================================

  async function processResponse(response, matched, method) {
    try {
      const respRules = matched.filter(hasRespMod);
      if (!respRules.length) return response;
      // Odpowiedzi opaque / błędne — nie da się odczytać ani odtworzyć
      if (response.type === "opaque" || response.type === "opaqueredirect" || response.status === 0) {
        return response;
      }

      let status = response.status;
      let statusText = response.statusText;
      let headers = new Headers(response.headers);

      let bodyText = null;
      let bodyReadable = true;
      try {
        bodyText = await response.clone().text();
      } catch (_) {
        bodyReadable = false;
      }

      // --- statyczne modyfikacje ---
      const sOverride = respStatusOf(respRules);
      if (sOverride) status = sOverride;
      for (const r of respRules) {
        applyHeaders(headers, r.respHeaders);
        if (bodyReadable && r.respMode && r.respMode !== "none") {
          bodyText = applyRespBodyText(bodyText == null ? "" : bodyText, r);
        }
      }

      // --- interaktywna edycja odpowiedzi ---
      if (respRules.some((r) => r.respInteractive)) {
        const res = await showModal({
          mode: "response",
          badge: "RESP " + status,
          title: (respRules.find((r) => r.respInteractive) || {}).name,
          primaryLabel: "Status HTTP",
          primaryValue: String(status),
          headersText: headersToText(headers),
          body: bodyReadable ? (bodyText == null ? "" : String(bodyText)) : "",
          bodyEditable: bodyReadable,
        });
        if (res.action === "original") return response;
        const st = parseInt(res.primary, 10);
        if (st) status = st;
        headers = pairsToHeaders(parseHeaderPairs(res.headers));
        if (bodyReadable) bodyText = res.body;
      }

      // --- budowa nowej odpowiedzi ---
      const noBody = status === 204 || status === 304 || String(method || "").toUpperCase() === "HEAD";
      let outBody;
      if (noBody) outBody = null;
      else if (bodyReadable) outBody = bodyText;
      else outBody = await response.clone().arrayBuffer();

      try {
        return new Response(outBody, { status: status, statusText: statusText, headers: headers });
      } catch (_) {
        // np. niedozwolony status — oddaj oryginał
        return response;
      }
    } catch (_) {
      return response;
    }
  }

  // ============================================================
  //  fetch
  // ============================================================

  const origFetch = window.fetch;
  if (typeof origFetch === "function") {
    window.fetch = async function (input, init) {
      let matched = null;
      let method = "GET";
      let sendPromise = null;
      try {
        if (!STATE.enabled) return origFetch.call(this, input, init);

        const isReq = typeof Request !== "undefined" && input instanceof Request;
        const requestUrl = isReq ? input.url : String(input);
        method = (init && init.method) || (isReq ? input.method : "GET") || "GET";

        matched = matchingRules(requestUrl, method);
        if (matched.length === 0) return origFetch.call(this, input, init);

        const interactive = matched.some(isInteractive);
        const bodyMods = matched.some(hasBodyMod);
        const queryMods = matched.some((r) => Array.isArray(r.queryParams) && r.queryParams.length);
        const headerMods = matched.some((r) => Array.isArray(r.headers) && r.headers.length);
        const reqRewrite = interactive || bodyMods || queryMods || headerMods;
        const needBody = bodyMods || interactive;

        // odczyt body
        let body;
        let bodyKnown = false;
        if (init && "body" in init) {
          body = init.body;
          bodyKnown = true;
        } else if (isReq && needBody && hasBody(method)) {
          try {
            body = await input.clone().text();
            bodyKnown = true;
          } catch (_) {}
        }
        if (!reqRewrite) {
          // brak modyfikacji requestu — wyślij oryginał, przetwórz tylko odpowiedź
          sendPromise = origFetch.call(this, input, init);
        } else if (isReq && needBody && !bodyKnown && hasBody(method)) {
          sendPromise = origFetch.call(this, input, init); // nie umiemy odtworzyć ciała
        } else {
          // URL + query
          const urlObj = new URL(requestUrl, baseUrl());
          for (const r of matched) applyQuery(urlObj, r);
          // nagłówki
          const headers = new Headers((init && init.headers) || (isReq ? input.headers : {}) || {});
          for (const r of matched) applyHeaders(headers, r.headers);
          // body statycznie
          const bodyEditable = typeof body === "string" || body == null;
          let finalBody = body;
          if (bodyMods) {
            for (const r of matched) {
              if (!hasBodyMod(r)) continue;
              if (typeof finalBody === "string" || finalBody == null) finalBody = applyReqBody(typeof finalBody === "string" ? finalBody : "", r);
              else if (r.bodyMode === "replace") finalBody = r.bodyReplace == null ? "" : String(r.bodyReplace);
            }
          }

          if (interactive) {
            const res = await showModal({
              mode: "request",
              badge: String(method).toUpperCase(),
              title: (matched.find(isInteractive) || {}).name,
              primaryLabel: "URL (z query stringiem)",
              primaryValue: urlObj.href,
              headersText: headersToText(headers),
              body: bodyEditable ? (finalBody == null ? "" : String(finalBody)) : "",
              bodyEditable: bodyEditable && hasBody(method),
            });
            if (res.action === "block") {
              return Promise.reject(new DOMException("Zablokowano w Request Modifier", "AbortError"));
            }
            if (res.action === "original") {
              sendPromise = origFetch.call(this, input, init);
            } else {
              const eHeaders = pairsToHeaders(parseHeaderPairs(res.headers));
              const finalInit = buildFetchInit(isReq, input, init, method, eHeaders);
              if (hasBody(method)) finalInit.body = bodyEditable ? res.body : finalBody;
              sendPromise = origFetch.call(window, res.primary || urlObj.href, finalInit);
            }
          } else {
            const finalInit = buildFetchInit(isReq, input, init, method, headers);
            if ((bodyKnown || bodyMods) && hasBody(method)) finalInit.body = finalBody;
            else if (bodyKnown && !isReq) finalInit.body = finalBody;
            sendPromise = origFetch.call(window, urlObj.href, finalInit);
          }
        }
      } catch (err) {
        try {
          console.warn("[Request Modifier] fetch błąd (request), wysyłam oryginał:", err);
        } catch (_) {}
        if (!sendPromise) return origFetch.call(this, input, init);
      }

      // od tego miejsca request jest już wysłany — nie wysyłamy ponownie
      const response = await sendPromise;
      return processResponse(response, matched || [], method);
    };
  }

  // ============================================================
  //  XMLHttpRequest
  // ============================================================

  try {
    const XHR = XMLHttpRequest.prototype;
    const origOpen = XHR.open;
    const origSend = XHR.send;
    const origSetHeader = XHR.setRequestHeader;

    const dRespText = Object.getOwnPropertyDescriptor(XHR, "responseText");
    const dResp = Object.getOwnPropertyDescriptor(XHR, "response");
    const dStatus = Object.getOwnPropertyDescriptor(XHR, "status");
    const dReadyState = Object.getOwnPropertyDescriptor(XHR, "readyState");

    function installRespShadow(xhr, rules) {
      const bodyRules = rules.filter((r) => r.respMode && r.respMode !== "none");
      const sOverride = respStatusOf(rules);

      if (sOverride && dStatus && dStatus.get) {
        try {
          Object.defineProperty(xhr, "status", {
            configurable: true,
            get: function () {
              const real = dStatus.get.call(this);
              return this.readyState >= 2 && real ? sOverride : real;
            },
          });
        } catch (_) {}
      }

      if (bodyRules.length && dRespText && dRespText.get) {
        try {
          Object.defineProperty(xhr, "responseText", {
            configurable: true,
            get: function () {
              const t = dRespText.get.call(this);
              if (this.readyState < 4) return t;
              let out = t;
              for (const r of bodyRules) out = applyRespBodyText(typeof out === "string" ? out : "", r);
              return out;
            },
          });
        } catch (_) {}
      }

      if (bodyRules.length && dResp && dResp.get) {
        try {
          Object.defineProperty(xhr, "response", {
            configurable: true,
            get: function () {
              const rt = this.responseType;
              if (this.readyState < 4 || rt === "blob" || rt === "arraybuffer" || rt === "document") {
                return dResp.get.call(this);
              }
              if (rt === "" || rt === "text") {
                let out = String(dResp.get.call(this) == null ? "" : dResp.get.call(this));
                for (const r of bodyRules) out = applyRespBodyText(out, r);
                return out;
              }
              if (rt === "json") {
                return transformRespObject(dResp.get.call(this), bodyRules);
              }
              return dResp.get.call(this);
            },
          });
        } catch (_) {}
      }
    }

    // ---- interaktywna modyfikacja odpowiedzi XHR (okno edycji) ----
    // Zakładamy, że nasze wewnętrzne listenery, rejestrowane w open(), uruchamiają
    // się PRZED handlerami aplikacji (strona ustawia on*/addEventListener dopiero po
    // open()). Dzięki temu stopImmediatePropagation wstrzymuje dostawę zdarzeń
    // zakończenia do czasu zamknięcia okna, po czym re-emitujemy je z edytowanymi
    // danymi (status/nagłówki/body cieniujemy getterami tak jak w trybie statycznym).

    function realReadyState(xhr) {
      try {
        return dReadyState && dReadyState.get ? dReadyState.get.call(xhr) : xhr.readyState;
      } catch (_) {
        return xhr.readyState;
      }
    }
    function realStatusVal(xhr) {
      try {
        return dStatus && dStatus.get ? dStatus.get.call(xhr) : xhr.status;
      } catch (_) {
        return xhr.status;
      }
    }
    function rawHeaderText(headers) {
      const lines = [];
      try {
        headers.forEach((value, key) => lines.push(key + ": " + value));
      } catch (_) {}
      return lines.length ? lines.join("\r\n") + "\r\n" : "";
    }

    function installRespGate(xhr) {
      xhr.__reqmod.gate = { state: "idle" };
      ["readystatechange", "load", "loadend"].forEach(function (type) {
        try {
          xhr.addEventListener(type, function (ev) {
            handleTerminal(xhr, ev);
          }, false);
        } catch (_) {}
      });
    }

    function handleTerminal(xhr, ev) {
      const info = xhr.__reqmod;
      const gate = info && info.gate;
      if (!gate || gate.state === "delivered") return; // zdarzenia re-emitowane przepuszczamy
      if (realReadyState(xhr) !== 4) return; // stany < 4 bez zmian
      const status = realStatusVal(xhr);
      const rt = xhr.responseType;
      const readable = rt === "" || rt === "text" || rt === "json";
      if (!status || !readable) return; // błąd/abort/timeout albo body nieczytelne — bez okna
      ev.stopImmediatePropagation(); // wstrzymaj dostawę do aplikacji
      if (gate.state === "idle") {
        gate.state = "pending";
        openRespModal(xhr).catch(function () {
          deliver(xhr);
        });
      }
    }

    async function openRespModal(xhr) {
      const info = xhr.__reqmod;
      const respRules = info.respRules || [];
      let status = realStatusVal(xhr);

      let bodyText = "";
      try {
        if (xhr.responseType === "json") {
          const obj = dResp && dResp.get ? dResp.get.call(xhr) : xhr.response;
          bodyText = obj == null ? "" : JSON.stringify(obj, null, 2);
        } else {
          const t = dRespText && dRespText.get ? dRespText.get.call(xhr) : xhr.responseText;
          bodyText = t == null ? "" : String(t);
        }
      } catch (_) {}

      let headers = new Headers();
      try {
        parseHeaderPairs(xhr.getAllResponseHeaders()).forEach(function (p) {
          try {
            headers.set(p[0], p[1]);
          } catch (_) {}
        });
      } catch (_) {}

      // statyczne modyfikacje najpierw — okno pokazuje wartości już zmienione (jak fetch)
      const sOverride = respStatusOf(respRules);
      if (sOverride) status = sOverride;
      for (const r of respRules) {
        applyHeaders(headers, r.respHeaders);
        if (r.respMode && r.respMode !== "none") bodyText = applyRespBodyText(bodyText, r);
      }

      const res = await showModal({
        mode: "response",
        badge: "RESP " + status,
        title: (respRules.find((r) => r.respInteractive) || {}).name,
        primaryLabel: "Status HTTP",
        primaryValue: String(status),
        headersText: headersToText(headers),
        body: bodyText,
        bodyEditable: true,
      });

      if (res.action === "original") {
        deliver(xhr); // oddaj oryginał bez zmian (bez cieniowania getterów)
        return;
      }
      const st = parseInt(res.primary, 10);
      if (st) status = st;
      headers = pairsToHeaders(parseHeaderPairs(res.headers));
      bodyText = res.body == null ? "" : String(res.body);

      installEditedGetters(xhr, status, headers, bodyText);
      deliver(xhr);
    }

    function installEditedGetters(xhr, status, headers, bodyText) {
      if (dStatus && dStatus.get) {
        try {
          Object.defineProperty(xhr, "status", {
            configurable: true,
            get: function () {
              return status;
            },
          });
        } catch (_) {}
      }
      if (dRespText && dRespText.get) {
        try {
          Object.defineProperty(xhr, "responseText", {
            configurable: true,
            get: function () {
              return bodyText;
            },
          });
        } catch (_) {}
      }
      if (dResp && dResp.get) {
        try {
          Object.defineProperty(xhr, "response", {
            configurable: true,
            get: function () {
              if (this.responseType === "json") {
                try {
                  return JSON.parse(bodyText);
                } catch (_) {
                  return null;
                }
              }
              return bodyText;
            },
          });
        } catch (_) {}
      }
      const raw = rawHeaderText(headers);
      try {
        Object.defineProperty(xhr, "getAllResponseHeaders", {
          configurable: true,
          value: function () {
            return raw;
          },
        });
      } catch (_) {}
      try {
        Object.defineProperty(xhr, "getResponseHeader", {
          configurable: true,
          value: function (name) {
            try {
              return headers.get(String(name));
            } catch (_) {
              return null;
            }
          },
        });
      } catch (_) {}
    }

    function deliver(xhr) {
      const gate = xhr.__reqmod && xhr.__reqmod.gate;
      if (!gate || gate.state === "delivered") return;
      gate.state = "delivered";
      // odtwórz sekwencję zdarzeń zakończenia — nasze listenery przepuszczą je dalej,
      // a handlery aplikacji odczytają już wartości z edytowanych getterów
      try {
        xhr.dispatchEvent(new Event("readystatechange"));
      } catch (_) {}
      try {
        xhr.dispatchEvent(new ProgressEvent("load"));
      } catch (_) {}
      try {
        xhr.dispatchEvent(new ProgressEvent("loadend"));
      } catch (_) {}
    }

    function reopenAndSend(xhr, method, url, headerPairs, body) {
      const wc = xhr.withCredentials;
      const rt = xhr.responseType;
      const to = xhr.timeout;
      origOpen.call(xhr, method, url);
      try {
        xhr.withCredentials = wc;
      } catch (_) {}
      try {
        if (rt) xhr.responseType = rt;
      } catch (_) {}
      try {
        if (to) xhr.timeout = to;
      } catch (_) {}
      for (const pair of headerPairs) {
        try {
          origSetHeader.call(xhr, pair[0], pair[1] == null ? "" : String(pair[1]));
        } catch (_) {}
      }
      origSend.call(xhr, body);
    }

    XHR.open = function (method, url) {
      const rest = Array.prototype.slice.call(arguments, 2);
      this.__reqmod = { method: method, originalUrl: String(url), rules: [], recordedHeaders: [] };
      try {
        const abs = new URL(String(url), baseUrl());
        const matched = matchingRules(abs.href, method);
        if (matched.length) {
          for (const r of matched) applyQuery(abs, r);
          this.__reqmod.rules = matched;
          this.__reqmod.finalUrl = abs.href;
          this.__reqmod.interactive = matched.some(isInteractive);
          // --- odpowiedź ---
          if (matched.some((r) => r.respInteractive)) {
            // interaktywnie: pełna kontrola nad dostarczeniem (okno edycji odpowiedzi)
            this.__reqmod.respRules = matched.filter(hasRespMod);
            installRespGate(this);
          } else {
            // statycznie: cieniowanie getterów (status / body), bez okna
            const respRules = matched.filter(
              (r) => (r.respMode && r.respMode !== "none") || (r.respStatus && String(r.respStatus).trim() !== "")
            );
            if (respRules.length) installRespShadow(this, respRules);
          }
          return origOpen.apply(this, [method, abs.href].concat(rest));
        }
      } catch (_) {}
      return origOpen.apply(this, [method, url].concat(rest));
    };

    XHR.setRequestHeader = function (key, value) {
      try {
        if (this.__reqmod) this.__reqmod.recordedHeaders.push({ key: key, value: value });
      } catch (_) {}
      return origSetHeader.apply(this, arguments);
    };

    XHR.send = function (body) {
      const xhr = this;
      const info = xhr.__reqmod;
      try {
        if (info && info.rules && info.rules.length) {
          // ---- request interaktywny ----
          if (info.interactive) {
            const editable = typeof body === "string" || body == null;
            const hdrs = new Headers();
            for (const h of info.recordedHeaders) {
              try {
                hdrs.set(h.key, h.value);
              } catch (_) {}
            }
            for (const r of info.rules) applyHeaders(hdrs, r.headers);

            let pbody = editable ? (body == null ? "" : String(body)) : body;
            if (editable) for (const r of info.rules) if (hasBodyMod(r)) pbody = applyReqBody(typeof pbody === "string" ? pbody : "", r);

            showModal({
              mode: "request",
              badge: String(info.method).toUpperCase(),
              title: (info.rules.find(isInteractive) || {}).name,
              primaryLabel: "URL (z query stringiem)",
              primaryValue: info.finalUrl || info.originalUrl,
              headersText: headersToText(hdrs),
              body: editable ? pbody : "",
              bodyEditable: editable,
            }).then(
              (res) => {
                try {
                  if (res.action === "block") {
                    try {
                      xhr.abort();
                    } catch (_) {}
                    return;
                  }
                  if (res.action === "original") {
                    reopenAndSend(xhr, info.method, info.originalUrl, info.recordedHeaders.map((h) => [h.key, h.value]), body);
                    return;
                  }
                  const eUrl = res.primary || info.finalUrl || info.originalUrl;
                  const eHeaders = parseHeaderPairs(res.headers);
                  const eBody = editable ? res.body : body;
                  reopenAndSend(xhr, info.method, eUrl, eHeaders, eBody);
                } catch (_) {
                  try {
                    origSend.call(xhr, body);
                  } catch (_) {}
                }
              },
              () => {
                try {
                  origSend.call(xhr, body);
                } catch (_) {}
              }
            );
            return;
          }

          // ---- request statyczny ----
          for (const r of info.rules) {
            if (Array.isArray(r.headers)) {
              for (const h of r.headers) {
                if (h && h.op !== "remove" && h.key) {
                  try {
                    origSetHeader.call(xhr, h.key, h.value == null ? "" : String(h.value));
                  } catch (_) {}
                }
              }
            }
          }
          let newBody = body;
          let modified = false;
          for (const r of info.rules) {
            if (!hasBodyMod(r)) continue;
            if (typeof newBody === "string" || newBody == null) {
              newBody = applyReqBody(typeof newBody === "string" ? newBody : "", r);
              modified = true;
            } else if (r.bodyMode === "replace") {
              newBody = r.bodyReplace == null ? "" : String(r.bodyReplace);
              modified = true;
            }
          }
          return origSend.call(xhr, modified ? newBody : body);
        }
      } catch (err) {
        try {
          console.warn("[Request Modifier] XHR błąd, wysyłam oryginał:", err);
        } catch (_) {}
      }
      return origSend.call(xhr, body);
    };
  } catch (_) {}
})();
