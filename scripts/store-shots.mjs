// Builds the Chrome Web Store screenshots (1280x800) in English and Polish:
// store/screenshots/hold-my-request-<n>.png and hold-my-request-pl-<n>.png.
// Loads the real extension into Playwright's Chromium, fills it with sample rules,
// captures the popup and the in-page edit window, then lays each capture out on a slide.
// Run: node scripts/store-shots.mjs   (needs Playwright, local or global, with its Chromium)
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "store", "screenshots");

// Playwright from this repo, $PLAYWRIGHT_DIR, the global npm root or the Claude flow install.
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const candidates = ["playwright"];
  if (process.env.PLAYWRIGHT_DIR) candidates.push(process.env.PLAYWRIGHT_DIR);
  try {
    candidates.push(path.join(execSync("npm root -g").toString().trim(), "playwright"));
  } catch {}
  candidates.push(path.join(homedir(), ".claude", "flow", "node_modules", "playwright"));
  for (const c of candidates) {
    try {
      return require(c);
    } catch {}
  }
  throw new Error("Playwright not found. Install it (npm i -D playwright) or set PLAYWRIGHT_DIR.");
}
const { chromium } = loadPlaywright();

const POPUP = { width: 580, height: 698 };
// the shop page renders at 1000x817 and is shown scaled to 798x652, like a zoomed-out browser
const SHOP = { width: 1000, height: 817 };
const SHOP_SHOWN = { width: 798, height: 652 };

const RULE_NAMES = {
  en: [
    "Create user: admin role and debug flags",
    "Orders: simulate a server error",
    "Checkout: edit each call by hand",
    "Products: empty list",
  ],
  pl: [
    "Tworzenie użytkownika: rola admina i flagi debug",
    "Zamówienia: symulacja błędu serwera",
    "Checkout: ręczna edycja każdego wywołania",
    "Produkty: pusta lista",
  ],
};

function sampleRules(lang) {
  const n = RULE_NAMES[lang];
  const base = {
    enabled: true, matchType: "substring", interactive: false, methods: [],
    queryParams: [], headers: [], bodyMode: "none", bodyReplace: "", bodyMerge: "",
    respStatus: "", respMode: "none", respReplace: "", respMerge: "", respHeaders: [], respInteractive: false,
  };
  return [
    {
      ...base, id: "r1", name: n[0], urlPattern: "api.example.com/users", methods: ["POST"],
      queryParams: [{ op: "set", key: "dryRun", value: "true" }, { op: "remove", key: "cache" }],
      headers: [{ op: "set", key: "X-Debug", value: "1" }, { op: "set", key: "X-Tenant", value: "staging" }],
      bodyMode: "merge", bodyMerge: '{\n  "role": "admin",\n  "emailVerified": true\n}',
    },
    {
      ...base, id: "r2", name: n[1], urlPattern: "/api/orders", methods: ["GET"], respStatus: "500",
      respMode: "replace", respReplace: '{\n  "error": "Internal Server Error",\n  "code": "ORDERS_DB_TIMEOUT"\n}',
      respHeaders: [{ op: "set", key: "Retry-After", value: "30" }],
    },
    {
      ...base, id: "r3", name: n[2], urlPattern: "^https://shop\\.example\\.com/api/checkout",
      matchType: "regex", methods: ["POST", "PUT"], interactive: true, respInteractive: true,
      queryParams: [{ op: "set", key: "currency", value: "USD" }, { op: "set", key: "debug", value: "1" }],
      headers: [{ op: "set", key: "x-test-user", value: "qa-42" }, { op: "remove", key: "authorization" }],
      bodyMode: "merge", bodyMerge: '{ "coupon": "TEST100", "shipping": "free" }',
    },
    {
      ...base, id: "r4", enabled: false, name: n[3], urlPattern: "/api/products",
      respMode: "merge", respMerge: '{ "items": [] }',
    },
  ];
}

const COPY = {
  en: [
    {
      title: "Change API calls without touching your code",
      lead: "Create rules for the URLs you test. Each rule shows at a glance what it changes.",
      points: ["Match by text or regular expression", "Turn single rules or all of them on and off", "Multilingual interface"],
    },
    {
      title: "Rewrite the request before it leaves",
      lead: "Pick the requests by URL and method, then change what goes to the server.",
      points: ["Add, change or remove query parameters", "Set or remove headers", "Merge fields into a JSON body or replace it"],
    },
    {
      title: "Fake any response",
      lead: "Test error handling and edge cases without changing the backend.",
      points: ["Change the HTTP status, for example to 500", "Replace or merge the response body", "Add response headers"],
    },
    {
      title: "Edit one call by hand",
      lead: "With manual editing on, a window opens on the page for every matching request.",
      points: ["Values set by your rule are highlighted", "Edit the URL, headers and body", "Send, send the original or block"],
    },
  ],
  pl: [
    {
      title: "Zmieniaj wywołania API bez ruszania kodu",
      lead: "Twórz reguły dla adresów, które testujesz. Każda reguła od razu pokazuje, co zmienia.",
      points: ["Dopasowanie po tekście albo wyrażeniu regularnym", "Włączanie i wyłączanie reguł pojedynczo albo wszystkich naraz", "Interfejs wielojęzyczny"],
    },
    {
      title: "Zmień request, zanim wyjdzie",
      lead: "Wybierz requesty po adresie i metodzie, a potem zmień to, co trafi do serwera.",
      points: ["Dodawanie, zmiana i usuwanie parametrów query", "Ustawianie i usuwanie nagłówków", "Scalanie pól JSON w body albo podmiana całości"],
    },
    {
      title: "Podstaw dowolną odpowiedź",
      lead: "Testuj obsługę błędów i przypadki brzegowe bez zmian w backendzie.",
      points: ["Zmiana statusu HTTP, np. na 500", "Podmiana albo scalenie body odpowiedzi", "Dodawanie nagłówków odpowiedzi"],
    },
    {
      title: "Edytuj wywołanie ręcznie",
      lead: "Z włączoną ręczną edycją przy każdym pasującym requeście na stronie otwiera się okno.",
      points: ["Wartości ustawione przez regułę są podświetlone", "Edycja URL-a, nagłówków i body", "Wyślij, wyślij oryginał albo zablokuj"],
    },
  ],
};

const SHOP_TEXT = { en: "Your cart", pl: "Koszyk" };

function shopPage(lang) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#f4f5f7;font-family:"Segoe UI",system-ui,sans-serif}
.card{margin:22px;background:#fff;border:1px solid #e3e6ea;border-radius:10px;padding:28px 16px}
h2{margin:0 0 18px;font-size:16px;color:#1b1f24}
.bar{height:9px;border-radius:5px;background:#d9dde3;margin:10px 0}
</style></head><body><div class="card"><h2>${SHOP_TEXT[lang]}</h2>
<div class="bar"></div><div class="bar" style="width:62%"></div><div class="bar" style="width:48%"></div></div>
<script>
localStorage.setItem("__reqmod_pretty_json__", "1");
setTimeout(() => {
  fetch("https://shop.example.com/api/checkout?cartId=8f3a21", {
    method: "POST",
    headers: { "content-type": "application/json", "x-client": "web-3.14", authorization: "Bearer 7d1c" },
    body: JSON.stringify({ items: [{ sku: "TSHIRT-M", qty: 2 }, { sku: "MUG", qty: 1 }] }),
  }).catch(() => {});
}, 1200);
</script></body></html>`;
}

const dataUri = (buf) => "data:image/png;base64," + buf.toString("base64");

function slide({ copy, shot, kind }) {
  const icon = dataUri(readFileSync(path.join(root, "icons", "icon48.png")));
  const frame =
    kind === "page"
      ? `<div class="frame page"><div class="addr">shop.example.com</div><img src="${shot}" width="${SHOP_SHOWN.width}" height="${SHOP_SHOWN.height}"></div>`
      : `<div class="frame"><img src="${shot}" width="${POPUP.width}" height="${POPUP.height}"></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:1280px;height:800px;overflow:hidden}
body{background:radial-gradient(ellipse 620px 520px at 220px 120px,#1d3766 0%,rgba(29,55,102,0) 100%),
radial-gradient(ellipse 420px 360px at 1240px 800px,#2e1f52 0%,rgba(46,31,82,0) 100%),#0d1016;
font-family:"Segoe UI",system-ui,sans-serif;color:#e8ecf1;position:relative}
.copy{position:absolute;left:72px;top:0;bottom:0;width:${kind === "page" ? 330 : 400}px;display:flex;flex-direction:column;justify-content:center}
.brand{display:flex;align-items:center;gap:10px;font-size:19px;font-weight:700;color:#F5B041;margin-bottom:26px}
.brand img{width:26px;height:26px}
h1{margin:0 0 20px;font-size:40px;line-height:1.15;font-weight:900;letter-spacing:-.3px}
p{margin:0 0 26px;font-size:17px;line-height:1.6;color:#9aa4b2}
ul{margin:0;padding:0;list-style:none}
li{position:relative;padding-left:22px;margin:0 0 12px;font-size:16px;line-height:1.4;color:#d6dbe2}
li::before{content:"";position:absolute;left:0;top:8px;width:7px;height:7px;border-radius:50%;background:#3b82f6}
.frame{position:absolute;left:520px;top:50px;border:1px solid #343a43;border-radius:12px;overflow:hidden;
box-shadow:0 24px 60px rgba(0,0,0,.45);line-height:0}
.frame.page{left:440px;background:#fff}
.addr{line-height:46px;height:46px;padding:0 22px;font-size:14px;font-weight:600;color:#1b1f24;background:#fff;border-bottom:1px solid #e3e6ea}
</style></head><body>
<div class="copy"><div class="brand"><img src="${icon}" alt="">Hold My Request</div>
<h1>${copy.title}</h1><p>${copy.lead}</p><ul>${copy.points.map((x) => `<li>${x}</li>`).join("")}</ul></div>
${frame}</body></html>`;
}

async function scrollTo(page, selector, offset) {
  await page.evaluate(
    ({ selector, offset }) => {
      document.activeElement && document.activeElement.blur();
      const el = document.querySelector(selector);
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - offset);
    },
    { selector, offset }
  );
}

// Playwright's own Chromium when present, else the newest one already downloaded
// (branded Chrome no longer loads unpacked extensions from the command line).
function chromiumPath() {
  if (existsSync(chromium.executablePath())) return undefined;
  const store = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(homedir(), "AppData", "Local", "ms-playwright");
  const dirs = existsSync(store) ? readdirSync(store).filter((d) => /^chromium-\d+$/.test(d)) : [];
  dirs.sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  for (const d of dirs) {
    const exe = path.join(store, d, "chrome-win64", "chrome.exe");
    if (existsSync(exe)) return exe;
  }
  return undefined;
}

async function main() {
  const profile = mkdtempSync(path.join(tmpdir(), "hmr-shots-"));
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    executablePath: chromiumPath(),
    headless: true,
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
  });
  try {
    let [worker] = context.serviceWorkers();
    if (!worker) worker = await context.waitForEvent("serviceworker");
    const extId = new URL(worker.url()).host;
    const popupUrl = `chrome-extension://${extId}/popup.html`;
    const slides = await context.newPage();
    await slides.setViewportSize({ width: 1280, height: 800 });

    for (const lang of ["en", "pl"]) {
      const shots = [];
      const popup = await context.newPage();
      await popup.setViewportSize(POPUP);
      await popup.goto(popupUrl);
      await popup.evaluate(
        (data) => new Promise((done) => chrome.storage.local.set(data, done)),
        { rules: sampleRules(lang), globalEnabled: true, lang }
      );
      await popup.reload();
      await popup.waitForSelector(".rule");
      await popup.waitForTimeout(500); // let the switch transitions finish
      shots.push({ buf: await popup.screenshot(), kind: "popup" });

      await popup.locator(".rule").nth(0).getByRole("button").first().click();
      await scrollTo(popup, "#req-section", 6);
      await popup.waitForTimeout(300);
      shots.push({ buf: await popup.screenshot(), kind: "popup" });

      await popup.click("#cancelBtn");
      await popup.locator(".rule").nth(1).getByRole("button").first().click();
      await scrollTo(popup, "#f-methods", 25);
      await popup.waitForTimeout(300);
      shots.push({ buf: await popup.screenshot(), kind: "popup" });
      await popup.close();

      const shop = await context.newPage();
      await shop.setViewportSize(SHOP);
      await shop.route("https://shop.example.com/**", (route) =>
        route.request().url().includes("/api/")
          ? route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' })
          : route.fulfill({ status: 200, contentType: "text/html", body: shopPage(lang) })
      );
      await shop.goto("https://shop.example.com/cart");
      await shop.waitForFunction(() =>
        Array.from(document.querySelectorAll("div")).some((d) => d.shadowRoot && d.shadowRoot.querySelector(".modal"))
      );
      await shop.waitForTimeout(300);
      shots.push({ buf: await shop.screenshot(), kind: "page" });
      await shop.close();

      for (let i = 0; i < shots.length; i++) {
        await slides.setContent(slide({ copy: COPY[lang][i], shot: dataUri(shots[i].buf), kind: shots[i].kind }));
        await slides.evaluate(() => document.fonts.ready);
        const name = `hold-my-request${lang === "en" ? "" : "-" + lang}-${i + 1}.png`;
        await slides.screenshot({ path: path.join(outDir, name) });
        console.log("  " + name);
      }
    }
  } finally {
    await context.close();
    rmSync(profile, { recursive: true, force: true });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
