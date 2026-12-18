/*
 * background.js — service worker.
 * The toolbar icon is the icons/ PNG artwork in colour while the extension is
 * active (globally on AND at least one rule enabled). Otherwise the same
 * artwork is shown in greyscale.
 */

const SIZES = [16, 32, 48, 128];
const iconPath = (s) => `icons/icon${s}.png`;
const INACTIVE_DARKEN = 1.8;

async function loadIcon(size) {
  const res = await fetch(chrome.runtime.getURL(iconPath(size)));
  const bitmap = await createImageBitmap(await res.blob());
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, size, size);
  return ctx.getImageData(0, 0, size, size);
}

// Greyscale with stretched darks: the coloured background turns mid-grey,
// white stays white, so the glyph keeps its contrast on light and dark toolbars.
function toInactive(img) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const v = Math.max(0, Math.round(255 - (255 - lum) * INACTIVE_DARKEN));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  return img;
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

  try {
    if (active) {
      const path = {};
      for (const s of SIZES) path[s] = iconPath(s);
      await chrome.action.setIcon({ path });
    } else {
      const imageData = {};
      for (const s of SIZES) imageData[s] = toInactive(await loadIcon(s));
      await chrome.action.setIcon({ imageData });
    }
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

// run on every service worker start (e.g. after it wakes up)
updateIcon();
