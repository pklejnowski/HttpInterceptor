/*
 * i18n.js: popup translations.
 * Static text: elements carry data-i18n (text), data-i18n-html (trusted markup
 * from this file), data-i18n-ph (placeholder), data-i18n-title (title) and
 * data-i18n-aria (aria-label). Dynamic text: I18N.t(key, params).
 *
 * Adding a language: add an entry to LANGUAGES and a dictionary to STRINGS (keys
 * missing there fall back to English), then the same entry to TEXT in
 * interceptor.js for the edit window on the page.
 */
(function () {
  "use strict";

  // shown in the language dropdown, each name in its own language
  const LANGUAGES = [
    { code: "en", name: "English" },
    { code: "pl", name: "Polski" },
  ];

  const STRINGS = {
    pl: {
      "app.subtitle": "Modyfikuje wychodzące <code>fetch</code> / <code>XHR</code> dla wskazanych URL-i.",
      "app.fullTitle": "Inflight: konfiguracja",
      "hd.tab": "⤢ Karta",
      "hd.tabTitle": "Otwórz w pełnej karcie (bez limitu wysokości)",
      "hd.window": "⧉ Okno",
      "hd.windowTitle": "Otwórz w osobnym oknie",
      "hd.global": "Włącz albo wyłącz wszystkie reguły",
      "hd.lang": "Język",

      "list.empty": "Brak reguł. Dodaj pierwszą, aby zacząć modyfikować requesty.",
      "list.add": "+ Dodaj regułę",
      "list.ruleToggle": "Włącz albo wyłącz regułę",
      "list.edit": "Edytuj",
      "list.delete": "Usuń",
      "list.noName": "(bez nazwy)",
      "list.noPattern": "(brak wzorca)",
      "tag.reqEdit": "edycja zapytania",
      "tag.allMethods": "wszystkie metody",
      "tag.query": "query: {n}",
      "tag.headers": "nagłówki: {n}",
      "tag.bodyMerge": "body scalone",
      "tag.bodyReplace": "body zastąpione",
      "tag.respStatus": "odpowiedź {s}",
      "tag.respBodyMerge": "body odpowiedzi scalone",
      "tag.respBodyReplace": "body odpowiedzi zastąpione",
      "tag.respHeaders": "nagłówki odpowiedzi: {n}",
      "tag.respEdit": "edycja odpowiedzi",

      "s1.title": "Kiedy reguła działa",
      "s1.desc": "Które requesty zostaną zmienione.",
      "f.name": "Nazwa",
      "f.namePh": "np. Test tworzenia użytkownika",
      "f.url": "Adres URL",
      "f.matchAria": "Sposób dopasowania",
      "f.contains": "Zawiera tekst",
      "f.regex": "Regex",
      "f.urlPh": "np. api.example.com/users",
      "f.urlPhRegex": "np. ^https://api\\.example\\.com/users/\\d+$",
      "f.urlHelp": "Reguła działa, gdy adres requestu zawiera ten tekst.",
      "f.urlHelpRegex": "Reguła działa, gdy adres requestu pasuje do wyrażenia regularnego.",
      "f.methods": "Metody",
      "f.allMethods": "Wszystkie",

      "s2.title": "Zmiany w requeście",
      "s2.desc": "Co zmienić, zanim request trafi do serwera.",
      "f.interactive": "Edytuj ręcznie przed wysłaniem",
      "f.interactiveDesc": "Przy każdym requeście pokaże się okno z URL-em, nagłówkami i body.",
      "f.query": "Parametry query",
      "f.queryHelp": "Jeden na linię. <code>klucz=wartość</code> ustawia, <code>-klucz</code> usuwa.",
      "f.headers": "Nagłówki",
      "f.headersHelp": "Jeden na linię. <code>Nazwa: wartość</code> ustawia, <code>-Nazwa</code> usuwa.",
      "f.body": "Body",
      "f.bodyAria": "Zmiana body",
      "mode.none": "Bez zmian",
      "mode.merge": "Scal z JSON",
      "mode.replace": "Zastąp całość",
      "f.format": "Formatuj",

      "s3.title": "Zmiany w odpowiedzi",
      "s3.desc": "Co zmienić, zanim odpowiedź trafi do aplikacji.",
      "f.respInteractive": "Edytuj ręcznie przed przekazaniem",
      "f.respInteractiveDesc": "Pokaże okno ze statusem, nagłówkami i body odpowiedzi (fetch i XHR).",
      "f.status": "Status HTTP",
      "f.statusPh": "oryginalny",
      "f.respHeaders": "Nagłówki odpowiedzi",
      "f.respHeadersHelp": "Jak wyżej. Dla XHR działają tylko w trybie ręcznej edycji.",
      "f.respBody": "Body odpowiedzi",
      "f.respBodyAria": "Zmiana body odpowiedzi",

      "act.clear": "Wyczyść zmiany",
      "act.clearTitle": "Wyczyść wszystkie zmiany (nazwa i adres URL zostają)",
      "act.cancel": "Anuluj",
      "act.save": "Zapisz",

      "count.none": "brak zmian",

      "body.mergeHint": "Pola tego obiektu nadpiszą albo uzupełnią body requestu.",
      "body.replaceHint": "Ten tekst zastąpi całe body requestu.",
      "body.replacePh": '{ "email": "test@test.pl" }',
      "resp.mergeHint": "Pola tego obiektu nadpiszą albo uzupełnią odpowiedź JSON.",
      "resp.replaceHint": "Ten tekst zastąpi całą treść odpowiedzi.",
      "json.ok": "✓ Poprawny JSON",
      "json.needObject": "Do scalenia potrzebny jest obiekt { … }",
      "json.error": "Błąd JSON: {m}",
      "json.plainText": "Zwykły tekst (nie JSON)",

      "err.noPattern": "Podaj adres URL albo jego fragment. Bez niego reguła nie ma czego dopasować.",
      "err.badRegex": "Niepoprawne wyrażenie regularne: {m}",
      "err.mergeJson": "Body do scalenia musi być poprawnym JSON-em: {m}",
      "err.mergeObject": 'Body do scalenia musi być obiektem JSON, np. { "pole": 1 }.',
      "err.status": "Status HTTP to trzy cyfry, np. 200, 404 albo 500.",

      "support.text": "Przydaje się?",
      "support.link": "Postaw mi kawę na Ko-fi",
      "support.title": "Otwiera ko-fi.com/pikej w nowej karcie",
    },

    en: {
      "app.subtitle": "Modifies outgoing <code>fetch</code> / <code>XHR</code> requests for the URLs you choose.",
      "app.fullTitle": "Inflight: settings",
      "hd.tab": "⤢ Tab",
      "hd.tabTitle": "Open in a full tab (no height limit)",
      "hd.window": "⧉ Window",
      "hd.windowTitle": "Open in a separate window",
      "hd.global": "Turn all rules on or off",
      "hd.lang": "Language",

      "list.empty": "No rules yet. Add the first one to start modifying requests.",
      "list.add": "+ Add rule",
      "list.ruleToggle": "Turn the rule on or off",
      "list.edit": "Edit",
      "list.delete": "Delete",
      "list.noName": "(no name)",
      "list.noPattern": "(no pattern)",
      "tag.reqEdit": "request editing",
      "tag.allMethods": "all methods",
      "tag.query": "query: {n}",
      "tag.headers": "headers: {n}",
      "tag.bodyMerge": "body merged",
      "tag.bodyReplace": "body replaced",
      "tag.respStatus": "response {s}",
      "tag.respBodyMerge": "response body merged",
      "tag.respBodyReplace": "response body replaced",
      "tag.respHeaders": "response headers: {n}",
      "tag.respEdit": "response editing",

      "s1.title": "When the rule applies",
      "s1.desc": "Which requests will be changed.",
      "f.name": "Name",
      "f.namePh": "e.g. Create user test",
      "f.url": "URL",
      "f.matchAria": "Match type",
      "f.contains": "Contains text",
      "f.regex": "Regex",
      "f.urlPh": "e.g. api.example.com/users",
      "f.urlPhRegex": "e.g. ^https://api\\.example\\.com/users/\\d+$",
      "f.urlHelp": "The rule applies when the request URL contains this text.",
      "f.urlHelpRegex": "The rule applies when the request URL matches this regular expression.",
      "f.methods": "Methods",
      "f.allMethods": "All",

      "s2.title": "Request changes",
      "s2.desc": "What to change before the request reaches the server.",
      "f.interactive": "Edit manually before sending",
      "f.interactiveDesc": "Every request opens a window with its URL, headers and body.",
      "f.query": "Query parameters",
      "f.queryHelp": "One per line. <code>key=value</code> sets, <code>-key</code> removes.",
      "f.headers": "Headers",
      "f.headersHelp": "One per line. <code>Name: value</code> sets, <code>-Name</code> removes.",
      "f.body": "Body",
      "f.bodyAria": "Body change",
      "mode.none": "No change",
      "mode.merge": "Merge JSON",
      "mode.replace": "Replace all",
      "f.format": "Format",

      "s3.title": "Response changes",
      "s3.desc": "What to change before the response reaches the app.",
      "f.respInteractive": "Edit manually before passing on",
      "f.respInteractiveDesc": "Opens a window with the response status, headers and body (fetch and XHR).",
      "f.status": "HTTP status",
      "f.statusPh": "original",
      "f.respHeaders": "Response headers",
      "f.respHeadersHelp": "Same as above. For XHR they work only in manual editing mode.",
      "f.respBody": "Response body",
      "f.respBodyAria": "Response body change",

      "act.clear": "Clear changes",
      "act.clearTitle": "Clear all changes (name and URL stay)",
      "act.cancel": "Cancel",
      "act.save": "Save",

      "count.none": "no changes",

      "body.mergeHint": "Fields of this object overwrite or extend the request body.",
      "body.replaceHint": "This text replaces the whole request body.",
      "body.replacePh": '{ "email": "test@test.com" }',
      "resp.mergeHint": "Fields of this object overwrite or extend the JSON response.",
      "resp.replaceHint": "This text replaces the whole response body.",
      "json.ok": "✓ Valid JSON",
      "json.needObject": "Merging needs an object { … }",
      "json.error": "JSON error: {m}",
      "json.plainText": "Plain text (not JSON)",

      "err.noPattern": "Enter a URL or part of it. Without it the rule has nothing to match.",
      "err.badRegex": "Invalid regular expression: {m}",
      "err.mergeJson": "The body to merge must be valid JSON: {m}",
      "err.mergeObject": 'The body to merge must be a JSON object, e.g. { "field": 1 }.',
      "err.status": "An HTTP status has three digits, e.g. 200, 404 or 500.",

      "support.text": "Find it useful?",
      "support.link": "Support me on Ko-fi",
      "support.title": "Opens ko-fi.com/pikej in a new tab",
    },
  };

  const DEFAULT_LANG = "en";
  let lang = DEFAULT_LANG;

  function t(key, params) {
    let s = (STRINGS[lang] && STRINGS[lang][key]) || STRINGS[DEFAULT_LANG][key] || key;
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
    return s;
  }

  // "brak zmian" / "1 zmiana" / "3 zmiany" / "5 zmian" and English equivalents
  function changes(n) {
    if (!n) return t("count.none");
    if (lang === "en") return n === 1 ? "1 change" : n + " changes";
    if (n === 1) return "1 zmiana";
    const last = n % 10;
    const teen = n % 100 >= 12 && n % 100 <= 14;
    return n + (last >= 2 && last <= 4 && !teen ? " zmiany" : " zmian");
  }

  function apply(root) {
    root = root || document;
    document.documentElement.lang = lang;
    root.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
    root.querySelectorAll("[data-i18n-html]").forEach((el) => (el.innerHTML = t(el.dataset.i18nHtml)));
    root.querySelectorAll("[data-i18n-ph]").forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
    root.querySelectorAll("[data-i18n-title]").forEach((el) => (el.title = t(el.dataset.i18nTitle)));
    root.querySelectorAll("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  }

  window.I18N = {
    t: t,
    changes: changes,
    apply: apply,
    DEFAULT_LANG: DEFAULT_LANG,
    LANGUAGES: LANGUAGES,
    get lang() {
      return lang;
    },
    setLang(value) {
      lang = STRINGS[value] ? value : DEFAULT_LANG;
      apply();
    },
  };
})();
