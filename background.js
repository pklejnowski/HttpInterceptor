/*
 * background.js — service worker.
 * Rysuje ikonę rozszerzenia w kolorze (gradient), gdy rozszerzenie jest aktywne
 * (globalnie włączony) ORAZ istnieje co najmniej jedna włączona reguła.
 * W przeciwnym razie ikona jest szara. Ikona generowana jest w locie
 * (OffscreenCanvas), więc nie potrzeba plików graficznych.
 */

const SIZES = [16, 32, 48, 128];
// active state: the same teal-to-blue gradient as the icons/ PNG files
const ACTIVE_FROM = "#14b8a6";
const ACTIVE_TO = "#3b82f6";
const GRAY = "#59616c";

function roundRectPath(ctx, x, y, w, h, r) {
  if (ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function renderIcon(size, active) {
  const s = size;
  const canvas = new OffscreenCanvas(s, s);
  const ctx = canvas.getContext("2d");
  let bg = GRAY;
  if (active) {
    bg = ctx.createLinearGradient(0, 0, s, s);
    bg.addColorStop(0, ACTIVE_FROM);
    bg.addColorStop(1, ACTIVE_TO);
  }

  ctx.clearRect(0, 0, s, s);

  // tło — zaokrąglony kwadrat w kolorze stanu
  roundRectPath(ctx, 0.5, 0.5, s - 1, s - 1, s * 0.24);
  ctx.fillStyle = bg;
  ctx.fill();

  // glif — dwa „suwaki" (kojarzą się z modyfikacją parametrów)
  const white = "#ffffff";
  ctx.lineWidth = Math.max(1.5, s * 0.085);
  ctx.lineCap = "round";
  ctx.strokeStyle = white;

  const x0 = s * 0.24;
  const x1 = s * 0.76;
  const y1 = s * 0.37;
  const y2 = s * 0.63;

  ctx.beginPath();
  ctx.moveTo(x0, y1);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x0, y2);
  ctx.lineTo(x1, y2);
  ctx.stroke();

  // gałki suwaków (białe kółka z otworem w kolorze tła)
  const kr = Math.max(1.6, s * 0.11);
  function knob(cx, cy) {
    ctx.beginPath();
    ctx.arc(cx, cy, kr, 0, Math.PI * 2);
    ctx.fillStyle = white;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0.6, kr * 0.45), 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
  }
  knob(s * 0.62, y1);
  knob(s * 0.38, y2);

  return ctx.getImageData(0, 0, s, s);
}

function computeActive(data) {
  const rules = Array.isArray(data && data.rules) ? data.rules : [];
  const globalOn = !data || data.globalEnabled !== false;
  const anyRuleOn = rules.some((r) => r && r.enabled !== false);
  return globalOn && anyRuleOn;
}

async function updateIcon() {
  let data = {};
  try {
    data = await chrome.storage.local.get(["rules", "globalEnabled"]);
  } catch (_) {}

  const active = computeActive(data);

  const imageData = {};
  for (const s of SIZES) imageData[s] = renderIcon(s, active);

  try {
    await chrome.action.setIcon({ imageData: imageData });
  } catch (_) {}
  try {
    await chrome.action.setTitle({
      title: chrome.i18n.getMessage(active ? "actionActive" : "actionInactive"),
    });
  } catch (_) {}
}

chrome.runtime.onInstalled.addListener(updateIcon);
chrome.runtime.onStartup.addListener(updateIcon);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.rules || changes.globalEnabled)) updateIcon();
});

// wywołanie przy każdym starcie service workera (np. po wybudzeniu)
updateIcon();
