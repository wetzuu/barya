// Things that depend on where Barya runs: the Android app, an installed
// home-screen app, or a normal browser tab.
import { $, closeSheet, isSheetOpen, toast } from './ui.js';

const INSTALL_DISMISSED_KEY = 'barya.instDismissed';

export const inAndroidApp = () => Boolean(window.BaryaAndroid);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS =
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- "Install Barya" prompts (browser only) ---------- */

let installEvent = null;

function bannerDismissed() {
  try {
    return localStorage.getItem(INSTALL_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function updateInstallUi() {
  const canInstall = !inAndroidApp() && !isStandalone() && (installEvent || isIOS);
  $('instCard').hidden = !canInstall;
  $('instBtn').hidden = !installEvent;
  $('instTxt').textContent = installEvent
    ? 'Add Barya to your home screen. It opens full-screen like a regular app and works without internet.'
    : 'On iPhone or iPad: open this page in Safari, tap the Share button, then “Add to Home Screen”.';
  $('instBar').hidden = !canInstall || bannerDismissed();
  $('instBarBtn').hidden = !installEvent;
  $('instBarTxt').textContent = installEvent
    ? 'Opens full-screen and works offline.'
    : 'Tap Share, then “Add to Home Screen”.';
}

async function install() {
  if (!installEvent) return;
  installEvent.prompt();
  const choice = await installEvent.userChoice.catch(() => null);
  installEvent = null;
  updateInstallUi();
  if (choice?.outcome === 'accepted') toast('Barya is on your home screen');
}

function initInstallPrompt() {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvent = e;
    updateInstallUi();
  });
  addEventListener('appinstalled', () => {
    installEvent = null;
    updateInstallUi();
  });
  $('instBtn').onclick = install;
  $('instBarBtn').onclick = install;
  $('instX').onclick = () => {
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, '1');
    } catch {
      /* ignore */
    }
    updateInstallUi();
  };
  updateInstallUi();
}

/* ---------- offline support ---------- */

function registerServiceWorker() {
  if (inAndroidApp() || !('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  try {
    navigator.storage?.persist?.();
  } catch {
    /* not supported */
  }
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/* ---------- Android back button ---------- */

// Called by MainActivity. Returns true when the press was handled here.
function exposeBackHandler() {
  window.baryaBack = () => {
    if (isSheetOpen()) {
      closeSheet();
      return true;
    }
    const view = location.hash.slice(1);
    if (view && view !== 'jars') {
      location.hash = 'jars';
      return true;
    }
    return false;
  };
}

export function initPlatform() {
  initInstallPrompt();
  registerServiceWorker();
  exposeBackHandler();
}
