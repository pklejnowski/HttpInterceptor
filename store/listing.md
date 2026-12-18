# Chrome Web Store listing

Text to paste into the Developer Dashboard. Upload `dist/hold-my-request-<version>.zip` built by
`scripts/build-zip.ps1`.

## Store listing

**Name** (from the manifest): Hold My Request: Intercept & Edit API Calls

**Category:** Developer Tools

**Language:** English (Polish, German, Spanish, Portuguese (Brazil), French, Japanese and Chinese (Simplified)
come from `_locales/pl`, `_locales/de`, `_locales/es`, `_locales/pt_BR`, `_locales/fr`, `_locales/ja` and
`_locales/zh_CN`)

**Summary** (from the manifest, max 132 characters):
Change outgoing fetch/XHR requests and their responses (query, headers, body, status) for chosen URLs. For testing your own API.

**Description:**

Hold My Request lets you change what a web page sends to your API and what it gets back, without touching the app's
code or setting up a proxy.

Create a rule for a URL (plain text or a regular expression) and pick what to change:

- Query parameters: add, change or remove them.
- Request headers: set or remove them.
- Request body: merge fields into a JSON body or replace the whole body.
- Response: change the HTTP status, the headers and the body before the app reads it.

Turn on manual editing and a window appears on the page for every matching request. You can edit the URL, headers
and body of that one call before it is sent, or the response before the app gets it. Values set by your rule
are highlighted. This is handy for trying many variants of a request quickly.

Works with requests the page makes through fetch and XMLHttpRequest. Rules are stored only in your browser.
Available in English, Polish, German, Spanish, Portuguese, French, Japanese and Chinese.

If the extension saves you time, you can support its development at https://ko-fi.com/pikej

**Privacy policy URL:** https://github.com/pklejnowski/ChromeWebStorePrivacy/blob/main/hold-my-request/privacy-policy.md
(a copy of `PRIVACY.md`: update both together).

**Screenshots** (1280×800, in `store/screenshots/`, upload in this order):

1. `hold-my-request-1.png`: the rule list with sample rules.
2. `hold-my-request-2.png`: request changes (query, headers, merged JSON body).
3. `hold-my-request-3.png`: response changes (status 500, replaced body).
4. `hold-my-request-4.png`: the manual edit window on a page.

## Polish listing

In the Store listing tab, add the language "Polish" and fill it in. The name and summary come from
`_locales/pl/messages.json`.

**Nazwa:** Hold My Request: przechwytuj i edytuj wywołania API

**Krótki opis** (z manifestu): Zmienia wychodzące requesty fetch/XHR i ich odpowiedzi (query, nagłówki, body, status)
dla wskazanych URL-i. Do testów własnego API.

**Opis:**

Hold My Request pozwala zmienić to, co strona wysyła do Twojego API i co od niego dostaje. Bez zmian w kodzie aplikacji i bez konfigurowania proxy.

Utwórz regułę dla adresu URL (zwykły tekst albo wyrażenie regularne) i wybierz, co zmienić:

- Parametry query: dodaj, zmień albo usuń.
- Nagłówki requestu: ustaw albo usuń.
- Body requestu: scal pola z JSON-em albo zastąp całe body.
- Odpowiedź: zmień status HTTP, nagłówki i body, zanim aplikacja je odczyta.

Włącz ręczną edycję, a przy każdym pasującym requeście na stronie pojawi się okno. Możesz w nim poprawić URL, nagłówki i body tego jednego wywołania przed wysłaniem albo odpowiedź, zanim trafi do aplikacji. Wartości ustawione przez regułę są podświetlone. To szybki sposób na sprawdzenie wielu wariantów requestu.

Działa z requestami wysyłanymi przez fetch i XMLHttpRequest. Reguły są zapisane tylko w Twojej przeglądarce. Interfejs po polsku, angielsku, niemiecku, hiszpańsku, portugalsku, francusku, japońsku i chińsku.

Jeśli rozszerzenie oszczędza Ci czas, możesz wesprzeć jego rozwój: https://ko-fi.com/pikej

**Zrzuty ekranu** (1280×800, w `store/screenshots/`, w tej kolejności): `hold-my-request-pl-1.png`, `hold-my-request-pl-2.png`,
`hold-my-request-pl-3.png`, `hold-my-request-pl-4.png`.

## Privacy practices tab

**Single purpose:**
Modify the fetch and XMLHttpRequest requests and responses of web pages according to rules the user defines, for
testing their own web API.

**Permission justification: storage**
Saves the user's rules, the global on/off switch and the chosen interface language in chrome.storage.local.

**Permission justification: host permissions (content scripts on all URLs)**
The user decides which API URLs to test, and they can be on any domain (localhost, staging, production). The content
script must run at document_start in the page's main world to wrap fetch and XMLHttpRequest before the page's own
code runs, because extension network APIs in Manifest V3 cannot change request bodies. Requests that match no rule
pass through untouched.

**Remote code:** No, I am not using remote code. All JavaScript is included in the package.

**Data usage:** the extension collects none of the listed data types. Tick the three certifications (no selling of
data, no use unrelated to the single purpose, no use for creditworthiness or lending).
