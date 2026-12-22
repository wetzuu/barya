import { state, commit, onChange, undoPoint } from './store.js';
import { goalById } from './budget.js';
import { $, $$, confirmTap, refreshSheet, toast } from './ui.js';
import { renderHome, updateGreeting } from './views/home.js';
import { initInsights, renderInsights, resetToCurrentMonth } from './views/insights.js';
import { initHistory, renderHistory } from './views/history.js';
import { initSettings, renderSettings } from './views/settings.js';
import { openAddBalance, openDaySheet, openGoal, openGoalForm, openShortcutForm, openTxForm } from './sheets.js';
import { initBackup } from './backup.js';
import { initPlatform } from './platform.js';

const VIEWS = ['jars', 'insights', 'history', 'options'];

function renderAll(opts) {
  renderHome(opts);
  renderHistory();
  renderSettings();
  if (!$('v-insights').hidden) renderInsights();
}

onChange((opts) => {
  renderAll(opts);
  refreshSheet();
});

/* ---------- routing (#jars, #insights, #history, #options) ---------- */

function showView() {
  let view = location.hash.slice(1);
  if (!VIEWS.includes(view)) view = 'jars';
  for (const v of VIEWS) $('v-' + v).hidden = v !== view;
  $$('.nav button').forEach((b) => b.setAttribute('aria-current', b.dataset.go === view ? 'page' : 'false'));

  if (view === 'insights') {
    resetToCurrentMonth();
    renderInsights(true);
  }
  if (view === 'jars') renderHome();
  scrollTo(0, 0);
}

/* ---------- taps on dynamically drawn content ---------- */

document.addEventListener('click', (e) => {
  const el = e.target.closest(
    '[data-go],[data-goal],[data-tx],[data-egoal],[data-ecut],[data-dcut],[data-emo],[data-note]',
  );
  if (!el) return;
  const d = el.dataset;

  if (d.go) location.hash = d.go;
  else if (d.goal) openGoal(d.goal);
  else if (d.tx) {
    const tx = state.tx.find((t) => t.id === d.tx);
    if (tx) openTxForm(tx);
  } else if (d.egoal) openGoalForm(goalById(d.egoal));
  else if (d.ecut) {
    const shortcut = state.cuts.find((c) => c.id === d.ecut);
    openShortcutForm(shortcut, { fromDaySheet: Boolean(el.closest('#sb')) });
  } else if (d.dcut) {
    confirmTap(el, () => {
      const undo = undoPoint();
      state.cuts = state.cuts.filter((c) => c.id !== d.dcut);
      commit();
      toast('Shortcut deleted', undo);
    });
  } else if (d.emo && $('fI')) $('fI').value = d.emo;
  else if (d.note && $('fN')) $('fN').value = d.note;
});

$('dayJar').onclick = openDaySheet;
$('addBal').onclick = openAddBalance;
$('wAdd').onclick = openAddBalance;
$('newGoal').onclick = () => openGoalForm();
$('addTx').onclick = () => openTxForm();

initInsights();
initHistory();
initSettings();
initBackup();
initPlatform();

addEventListener('hashchange', showView);
renderAll();
showView();

// Pick up a new day (and greeting) when the app comes back to the foreground.
addEventListener('visibilitychange', () => {
  if (!document.hidden) renderHome();
});
setInterval(updateGreeting, 60_000);
