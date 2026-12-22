import { state, replaceState, emptyState, undoPoint } from '../store.js';
import { goalBalance } from '../budget.js';
import { escapeHtml, peso } from '../format.js';
import { $, closeSheet, openSheet, toast } from '../ui.js';
import { shortcutRows } from '../components.js';
import { openGoalForm, openShortcutForm } from '../sheets.js';

export function renderSettings() {
  $('sGoals').innerHTML =
    state.goals
      .map(
        (g) => `<div class="mrow">
          <span class="ic" style="--c:${escapeHtml(g.color)}"><i class="dot" style="background:${escapeHtml(g.color)};width:16px;height:16px"></i></span>
          <span class="tm"><b>${escapeHtml(g.name)}</b><small>Saved ${peso(goalBalance(g.id))} of ${peso(g.target)}</small></span>
          <button class="mini" data-egoal="${escapeHtml(g.id)}">Edit</button>
        </div>`,
      )
      .join('') || '<p class="empty">No savings goals.</p>';

  $('sCuts').innerHTML = shortcutRows();
}

function confirmClearAll() {
  openSheet(
    `<h2>Clear everything?</h2>
    <p class="mut">All transactions are removed, and savings goals and shortcuts go back to the starting set, empty. You can undo right after.</p>
    <div class="acts" style="margin-top:18px">
      <button class="btn ghost" id="aN">Cancel</button>
      <button class="btn danger solid" id="aY">Clear all</button>
    </div>`,
    () => {
      $('aN').onclick = closeSheet;
      $('aY').onclick = () => {
        const undo = undoPoint();
        closeSheet();
        replaceState(emptyState());
        toast('All cleared. Fresh start!', undo);
      };
    },
  );
}

export function initSettings() {
  $('newGoal2').onclick = () => openGoalForm();
  $('newCut2').onclick = () => openShortcutForm();
  $('clear').onclick = confirmClearAll;
}
