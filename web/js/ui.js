import { round2 } from './format.js';

export const $ = (id) => document.getElementById(id);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- toast with optional Undo ---------- */

let toastTimer;
let undoAction = null;

export function toast(message, undo) {
  const el = $('toast');
  $('toastMsg').textContent = message;
  undoAction = undo || null;
  $('undo').hidden = !undo;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), undo ? 5000 : 2600);
}

$('undo').addEventListener('click', () => {
  undoAction?.();
  undoAction = null;
  $('toast').classList.remove('on');
});

/* ---------- bottom sheet ---------- */

let closeTimer;
let refreshOpenSheet = null;

/**
 * Show a bottom sheet. `onMount(body)` wires up its controls; `refresh` is
 * called to redraw it when data changes while it is open.
 */
export function openSheet(html, onMount, refresh) {
  clearTimeout(closeTimer);
  refreshOpenSheet = refresh || null;
  $('sb').innerHTML = html;
  $('sheet').hidden = false;
  $('scrim').hidden = false;
  document.body.classList.add('sh');
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('sho')));
  onMount?.($('sb'));
}

export function closeSheet() {
  document.body.classList.remove('sho');
  refreshOpenSheet = null;
  closeTimer = setTimeout(() => {
    $('sheet').hidden = true;
    $('scrim').hidden = true;
    document.body.classList.remove('sh');
    $('sb').innerHTML = '';
  }, 320);
}

export const isSheetOpen = () => document.body.classList.contains('sho');

export function refreshSheet() {
  if (isSheetOpen() && refreshOpenSheet) refreshOpenSheet();
}

$('scrim').addEventListener('click', closeSheet);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isSheetOpen()) closeSheet();
});

/* ---------- small form helpers ---------- */

/** First tap arms the button, second tap within 3s runs the action. */
export function confirmTap(button, action) {
  if (button.dataset.armed) return action();
  const label = button.textContent;
  button.dataset.armed = '1';
  button.classList.add('armed');
  button.textContent = 'Tap again to delete';
  setTimeout(() => {
    if (!button.isConnected) return;
    delete button.dataset.armed;
    button.classList.remove('armed');
    button.textContent = label;
  }, 3200);
}

/** Read a peso amount from an input; marks the field red when it isn't a number. */
export function readAmount(id) {
  const input = $(id);
  const value = round2(parseFloat(input.value));
  input.classList.toggle('bad', !(value >= 0));
  return value;
}

const EMOJI = ['🚌', '🛺', '🚕', '☕', '🍱', '🍢', '🍞', '🥬', '🛒', '📱', '⛽', '🧴', '🎁', '🍪'];
export const emojiPicker = () =>
  `<div class="emos">${EMOJI.map((e) => `<button type="button" data-emo="${e}" aria-label="Use ${e}">${e}</button>`).join('')}</div>`;
