import { state, commit, undoPoint, GOAL_COLORS, DEFAULT_TITLES } from './store.js';
import { availableBalance, dailyBudget, fillRatio, goalBalance, goalById } from './budget.js';
import { escapeHtml, isToday, MONTHS, peso, toInputValue, uid } from './format.js';
import { jarSvg, animateJars } from './jar.js';
import { $, $$, closeSheet, confirmTap, emojiPicker, openSheet, readAmount, toast } from './ui.js';
import { shortcutChips, shortcutRows, txRow } from './components.js';

const DAY_JAR_COLOR = '#E8836B';
const INCOME_NOTES = ['Salary', 'Allowance', 'Padala', 'Gift', 'Other'];

const leftOrOver = (remaining) => (remaining < 0 ? `${peso(-remaining)} over` : `${peso(remaining)} left`);

/* ---------- Expenses for the day (quick add) ---------- */

function logShortcut(shortcut) {
  const tx = { id: uid(), kind: 'out', title: shortcut.name, amt: shortcut.amt, icon: shortcut.icon, ts: Date.now() };
  state.tx.push(tx);
  commit({ bump: 'day' });
  const { remaining } = dailyBudget();
  toast(`${shortcut.name} ${peso(shortcut.amt)} · ${leftOrOver(remaining)} today`, () => {
    state.tx = state.tx.filter((t) => t.id !== tx.id);
    commit();
  });
}

// Tap a chip to log it, press and hold to edit it.
function bindShortcutChips(box) {
  let holdTimer = 0;
  let held = false;
  let startX = 0;
  let startY = 0;

  box.addEventListener('pointerdown', (e) => {
    const chip = e.target.closest('[data-cut]');
    held = false;
    if (!chip) return;
    startX = e.clientX;
    startY = e.clientY;
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      held = true;
      navigator.vibrate?.(12);
      openShortcutForm(
        state.cuts.find((c) => c.id === chip.dataset.cut),
        { fromDaySheet: true },
      );
    }, 520);
  });
  box.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 10) clearTimeout(holdTimer);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    box.addEventListener(type, () => clearTimeout(holdTimer));
  }
  box.addEventListener('contextmenu', (e) => {
    if (e.target.closest('[data-cut]')) e.preventDefault();
  });
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-custom]')) return openTxForm();
    const chip = e.target.closest('[data-cut]');
    if (!chip) return;
    if (held) {
      held = false;
      return;
    }
    const shortcut = state.cuts.find((c) => c.id === chip.dataset.cut);
    if (shortcut) logShortcut(shortcut);
  });
}

export function openDaySheet() {
  const budget = dailyBudget();
  const today = state.tx.filter((t) => t.kind === 'out' && isToday(t.ts)).sort((a, b) => b.ts - a.ts);
  const month = MONTHS[new Date().getMonth()];
  const plural = budget.daysLeft === 1 ? '' : 's';

  openSheet(
    `<div class="jhero">
      ${jarSvg('day-sheet', DAY_JAR_COLOR, budget.fill)}
      <div>
        <p class="lab">Expenses for the day</p>
        <b class="big2${budget.remaining < 0 ? ' neg' : ''}">${budget.remaining < 0 ? leftOrOver(budget.remaining) : peso(budget.remaining)}</b>
        <p class="mut sm">${budget.limit > 0 ? `left of ${peso(budget.limit)} today` : 'Add balance to set a daily limit'}</p>
      </div>
    </div>
    <div class="row2"><h3>Quick add</h3><button class="link" id="editShortcuts">Edit shortcuts</button></div>
    <div class="chips" id="qchips">${shortcutChips()}</div>
    <p class="hint">Tap to log · press and hold to edit</p>
    <h3>Spent today${budget.spent ? ` · ${peso(budget.spent)}` : ''}</h3>
    <div class="list">${today.map((t) => txRow(t, { timeOnly: true })).join('') || '<p class="empty">No expenses yet today.</p>'}</div>
    <p class="mut sm" style="margin-top:16px">Today's limit is your available balance spread over the
      ${budget.daysLeft} day${plural} left in ${month}. Spend less today and tomorrow's limit grows.</p>`,
    (body) => {
      animateJars(body);
      bindShortcutChips($('qchips'));
      $('editShortcuts').onclick = openShortcuts;
    },
    openDaySheet,
  );
}

/* ---------- add / edit a transaction ---------- */

export function openTxForm(existing) {
  const isNew = !existing;
  const t = existing || { kind: 'out', title: '', amt: '', icon: '', ts: Date.now() };
  const initialTime = toInputValue(t.ts);
  const isMove = t.kind === 'save' || t.kind === 'unsave';
  const goal = isMove ? goalById(t.goal) : null;
  const heading = isNew ? 'Log an expense' : isMove ? DEFAULT_TITLES[t.kind] : 'Edit transaction';

  openSheet(
    `<h2>${heading}</h2>
    ${isMove ? `<p class="mut" style="margin:-8px 0 14px">${t.kind === 'save' ? 'Into' : 'From'} ${escapeHtml(goal?.name || 'a goal')}</p>` : ''}
    <form id="f" class="form" novalidate>
      ${
        isMove
          ? ''
          : `<div class="seg2" style="margin:0">
              <label><input type="radio" name="kind" value="out"${t.kind === 'out' ? ' checked' : ''}><span>Expense</span></label>
              <label><input type="radio" name="kind" value="in"${t.kind === 'in' ? ' checked' : ''}><span>Money added</span></label>
            </div>
            <label>What for<input id="fT" maxlength="40" value="${escapeHtml(t.title)}" placeholder="e.g. Merienda" autocomplete="off"></label>`
      }
      <div class="${isMove ? '' : 'two'}">
        <label>Amount (₱)<input id="fA" type="number" inputmode="decimal" min="0" step="0.01" value="${t.amt}"></label>
        ${isMove ? '' : `<label>Icon<input id="fI" maxlength="8" value="${escapeHtml(t.icon)}" placeholder="🪙"></label>`}
      </div>
      ${isMove ? '' : emojiPicker()}
      <label>When<input id="fW" type="datetime-local" value="${initialTime}"></label>
      <div class="acts">
        ${isNew ? '' : '<button type="button" class="btn danger" id="fDel">Delete</button>'}
        <button class="btn pri">${isNew ? 'Log it' : 'Save changes'}</button>
      </div>
    </form>`,
    (body) => {
      $('f').onsubmit = (e) => {
        e.preventDefault();
        const amount = readAmount('fA');
        const title = isMove ? t.title : $('fT').value.trim();
        if (!isMove) $('fT').classList.toggle('bad', !title);
        if (!title || !(amount > 0)) {
          $('fA').classList.toggle('bad', !(amount > 0));
          return;
        }
        // Keep the original timestamp unless the user actually changed it.
        const timeInput = $('fW').value;
        const ts =
          timeInput === initialTime ? (isNew ? Date.now() : t.ts) : new Date(timeInput).getTime() || Date.now();
        const undo = undoPoint();
        const changes = isMove
          ? { amt: amount, ts }
          : {
              kind: body.querySelector('[name=kind]:checked').value,
              title,
              amt: amount,
              icon: $('fI').value.trim(),
              ts,
            };

        if (isNew) state.tx.push({ id: uid(), ...changes });
        else
          Object.assign(
            state.tx.find((x) => x.id === t.id),
            changes,
          );

        closeSheet();
        commit({ bump: changes.kind === 'out' ? 'day' : null });
        toast(isNew ? `${title} logged · ${peso(amount)}` : 'Transaction updated', undo);
      };

      if (!isNew) {
        $('fDel').onclick = (e) =>
          confirmTap(e.currentTarget, () => {
            const undo = undoPoint();
            state.tx = state.tx.filter((x) => x.id !== t.id);
            closeSheet();
            commit();
            toast('Transaction deleted', undo);
          });
      }
    },
  );
}

/* ---------- add balance ---------- */

export function openAddBalance() {
  openSheet(
    `<h2>Add balance</h2>
    <div class="seg2">
      <label><input type="radio" name="tm" value="add" checked><span>Add money</span></label>
      <label><input type="radio" name="tm" value="set"><span>Set exact balance</span></label>
    </div>
    <form id="f" class="form" novalidate>
      <label><span id="aL">Amount (₱)</span><input id="fA" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></label>
      <label id="nL">Note<input id="fN" value="Salary" maxlength="40"></label>
      <div class="notes" id="nC">${INCOME_NOTES.map((n) => `<button type="button" data-note="${n}">${n}</button>`).join('')}</div>
      <p class="mut sm" id="tH"></p>
      <button class="btn pri wide" id="tB">Add to balance</button>
    </form>`,
    (body) => {
      const mode = () => body.querySelector('[name=tm]:checked').value;
      const update = () => {
        const exact = mode() === 'set';
        $('nL').hidden = exact;
        $('nC').hidden = exact;
        $('aL').textContent = exact ? 'New available balance (₱)' : 'Amount (₱)';
        $('tB').textContent = exact ? 'Set balance' : 'Add to balance';
        $('tH').textContent = exact
          ? `Logs an adjustment so your available balance becomes exactly this amount. It's ${peso(availableBalance())} now.`
          : 'Goes into your available balance and raises your daily limit for the rest of the month.';
      };
      $$('[name=tm]', body).forEach((r) => (r.onchange = update));
      update();

      $('f').onsubmit = (e) => {
        e.preventDefault();
        const amount = readAmount('fA');
        const exact = mode() === 'set';
        if (!(amount > 0) && !(exact && amount >= 0)) {
          $('fA').classList.add('bad');
          return;
        }
        const undo = undoPoint();
        const ts = Date.now();

        if (exact) {
          const diff = Math.round((amount - availableBalance()) * 100) / 100;
          closeSheet();
          if (!diff) return toast('Already at that amount');
          state.tx.push({
            id: uid(),
            kind: diff > 0 ? 'in' : 'out',
            title: 'Balance adjustment',
            amt: Math.abs(diff),
            icon: '⚖️',
            ts,
          });
          commit({ bump: 'day' });
          return toast(`Balance set to ${peso(amount)}`, undo);
        }

        state.tx.push({ id: uid(), kind: 'in', title: $('fN').value.trim() || 'Top-up', amt: amount, icon: '💰', ts });
        closeSheet();
        commit({ bump: 'day' });
        toast(`Added ${peso(amount)} · today's limit is ${peso(dailyBudget().limit)}`, undo);
      };
    },
  );
}

/* ---------- savings goals ---------- */

export function openGoal(id) {
  const goal = goalById(id);
  if (!goal) return closeSheet();
  const saved = goalBalance(id);
  const fill = fillRatio(saved, goal.target);
  const history = state.tx
    .filter((t) => t.goal === id)
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 6);

  openSheet(
    `<div class="jhero">
      ${jarSvg('goal-sheet-' + goal.id, goal.color, fill)}
      <div>
        <p class="lab">${escapeHtml(goal.name)}</p>
        <b class="big2">${peso(saved)}</b>
        <p class="mut sm">of ${peso(goal.target)} goal · ${Math.round(fill * 100)}%</p>
      </div>
    </div>
    <div class="acts3">
      <button class="btn pri" id="gIn">Set aside</button>
      <button class="btn soft" id="gOut">Take out</button>
      <button class="btn ghost" id="gEd">Edit goal</button>
    </div>
    <h3>History</h3>
    <div class="list">${history.map((t) => txRow(t)).join('') || '<p class="empty">Nothing set aside yet.</p>'}</div>`,
    (body) => {
      animateJars(body);
      $('gIn').onclick = () => openMoveForm(id, 'save');
      $('gOut').onclick = () => openMoveForm(id, 'unsave');
      $('gEd').onclick = () => openGoalForm(goal);
    },
    () => openGoal(id),
  );
}

function openMoveForm(goalId, kind) {
  const goal = goalById(goalId);
  const into = kind === 'save';
  const max = into ? availableBalance() : goalBalance(goalId);

  openSheet(
    `<h2>${into ? 'Set aside' : 'Take out'}</h2>
    <p class="mut" style="margin:-8px 0 14px">${
      into
        ? `From your available balance into ${escapeHtml(goal.name)}`
        : `From ${escapeHtml(goal.name)} back to your available balance`
    }</p>
    <form id="f" class="form" novalidate>
      <label>Amount (₱)<input id="fA" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></label>
      <p class="mut sm">${into ? 'Available' : 'In this goal'}: ${peso(Math.max(0, max))}</p>
      <p class="err" id="fE" hidden></p>
      <button class="btn pri wide">${into ? 'Set aside' : 'Take out'}</button>
    </form>`,
    () => {
      $('f').onsubmit = (e) => {
        e.preventDefault();
        const amount = readAmount('fA');
        if (!(amount > 0)) return $('fA').classList.add('bad');
        if (amount > max + 0.001) {
          $('fE').hidden = false;
          $('fE').textContent = into
            ? `You only have ${peso(Math.max(0, max))} available.`
            : `This goal only holds ${peso(Math.max(0, max))}.`;
          $('fA').classList.add('bad');
          return;
        }
        const undo = undoPoint();
        state.tx.push({
          id: uid(),
          kind,
          title: DEFAULT_TITLES[kind],
          amt: amount,
          icon: into ? '🫙' : '↩️',
          ts: Date.now(),
          goal: goalId,
        });
        commit({ bump: goalId });
        openGoal(goalId);
        toast(`${peso(amount)} ${into ? 'set aside into' : 'taken out of'} ${goal.name}`, undo);
      };
    },
  );
}

export function openGoalForm(existing) {
  const isNew = !existing;
  const g = existing || { name: '', target: '', color: GOAL_COLORS[state.goals.length % GOAL_COLORS.length] };

  openSheet(
    `<h2>${isNew ? 'New savings goal' : 'Edit goal'}</h2>
    <form id="f" class="form" novalidate>
      <label>Name<input id="fT" maxlength="24" value="${escapeHtml(g.name)}" placeholder="e.g. Travel fund" autocomplete="off"></label>
      <label>Goal amount (₱)<input id="fA" type="number" inputmode="decimal" min="0" step="0.01" value="${g.target}"></label>
      <div class="flab">Color<div class="sw">${GOAL_COLORS.map(
        (c) =>
          `<label><input type="radio" name="col" value="${c}"${c === g.color ? ' checked' : ''} aria-label="Color ${c}"><i style="background:${c}"></i></label>`,
      ).join('')}</div></div>
      <p class="mut sm">The jar looks full when it reaches the goal.</p>
      <div class="acts">
        ${isNew ? '' : '<button type="button" class="btn danger" id="fDel">Delete goal</button>'}
        <button class="btn pri">${isNew ? 'Create goal' : 'Save changes'}</button>
      </div>
    </form>`,
    (body) => {
      $('f').onsubmit = (e) => {
        e.preventDefault();
        const name = $('fT').value.trim();
        const target = readAmount('fA');
        $('fT').classList.toggle('bad', !name);
        if (!name || !(target >= 0)) return;
        const color = body.querySelector('[name=col]:checked')?.value || GOAL_COLORS[0];
        const undo = undoPoint();
        if (isNew) state.goals.push({ id: uid(), name, target, color });
        else
          Object.assign(
            state.goals.find((x) => x.id === existing.id),
            { name, target, color },
          );
        closeSheet();
        commit();
        toast(isNew ? `${name} goal added` : 'Goal updated', undo);
      };

      if (!isNew) {
        $('fDel').onclick = (e) => {
          const saved = goalBalance(existing.id);
          confirmTap(e.currentTarget, () => {
            const undo = undoPoint();
            // Dropping the goal's moves puts its money back into the available balance.
            state.goals = state.goals.filter((x) => x.id !== existing.id);
            state.tx = state.tx.filter((t) => t.goal !== existing.id);
            closeSheet();
            commit();
            toast(`${existing.name} deleted${saved > 0 ? ` · ${peso(saved)} back in your balance` : ''}`, undo);
          });
        };
      }
    },
  );
}

/* ---------- quick-add shortcuts ---------- */

export function openShortcuts() {
  openSheet(
    `<h2>Quick-add shortcuts</h2>
    <p class="mut sm" style="margin:-6px 0 14px">These show up when you tap the Expenses for the day jar.</p>
    <div class="list">${shortcutRows()}</div>
    <button class="btn pri wide" id="nc" style="margin-top:16px">+ New shortcut</button>
    <button class="btn ghost wide" id="bk" style="margin-top:10px">Back to today</button>`,
    () => {
      $('nc').onclick = () => openShortcutForm(null, { fromDaySheet: true });
      $('bk').onclick = openDaySheet;
    },
    openShortcuts,
  );
}

export function openShortcutForm(existing, { fromDaySheet = false } = {}) {
  const isNew = !existing;
  const c = existing || { name: '', amt: '', icon: '' };
  const done = () => (fromDaySheet ? openDaySheet() : closeSheet());

  openSheet(
    `<h2>${isNew ? 'New shortcut' : 'Edit shortcut'}</h2>
    <form id="f" class="form" novalidate>
      <label>Name<input id="fT" maxlength="24" value="${escapeHtml(c.name)}" placeholder="e.g. Bus fare" autocomplete="off"></label>
      <div class="two">
        <label>Default amount (₱)<input id="fA" type="number" inputmode="decimal" min="0" step="0.01" value="${c.amt}"></label>
        <label>Icon<input id="fI" maxlength="8" value="${escapeHtml(c.icon)}" placeholder="🪙"></label>
      </div>
      ${emojiPicker()}
      <div class="acts">
        ${isNew ? '' : '<button type="button" class="btn danger" id="fDel">Delete</button>'}
        <button class="btn pri">${isNew ? 'Add shortcut' : 'Save changes'}</button>
      </div>
    </form>`,
    () => {
      $('f').onsubmit = (e) => {
        e.preventDefault();
        const name = $('fT').value.trim();
        const amount = readAmount('fA');
        $('fT').classList.toggle('bad', !name);
        if (!name || !(amount > 0)) {
          $('fA').classList.toggle('bad', !(amount > 0));
          return;
        }
        const undo = undoPoint();
        const values = { name, amt: amount, icon: $('fI').value.trim() || '🪙' };
        if (isNew) state.cuts.push({ id: uid(), ...values });
        else
          Object.assign(
            state.cuts.find((x) => x.id === existing.id),
            values,
          );
        commit();
        done();
        toast(isNew ? `${name} shortcut added` : 'Shortcut updated', undo);
      };

      if (!isNew) {
        $('fDel').onclick = (e) =>
          confirmTap(e.currentTarget, () => {
            const undo = undoPoint();
            state.cuts = state.cuts.filter((x) => x.id !== existing.id);
            commit();
            done();
            toast('Shortcut deleted', undo);
          });
      }
    },
  );
}
