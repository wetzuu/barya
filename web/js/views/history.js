import { state } from '../store.js';
import { goalById } from '../budget.js';
import { dayKey, dayLabel, MONTHS, peso } from '../format.js';
import { $, $$ } from '../ui.js';
import { txRow } from '../components.js';

const FILTERS = {
  all: () => true,
  out: (t) => t.kind === 'out',
  in: (t) => t.kind === 'in',
  savings: (t) => t.kind === 'save' || t.kind === 'unsave',
};

let activeFilter = 'all';
const openDays = new Set();

const chevron =
  '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

function matchesSearch(t, query) {
  if (!query) return true;
  if (t.title.toLowerCase().includes(query)) return true;
  return Boolean(t.goal && (goalById(t.goal)?.name || '').toLowerCase().includes(query));
}

function groupByDay(list) {
  const days = [];
  for (const t of list) {
    const key = dayKey(t.ts);
    if (days.at(-1)?.key !== key) days.push({ key, ts: t.ts, items: [], spent: 0, added: 0 });
    const day = days.at(-1);
    day.items.push(t);
    if (t.kind === 'out') day.spent += t.amt;
    if (t.kind === 'in') day.added += t.amt;
  }
  return days;
}

function daysAgo(ts) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const d = new Date(ts);
  return Math.round((today - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 864e5);
}

// The last 7 days are shown in full; older days collapse into one row each.
export function renderHistory() {
  const query = $('q').value.trim().toLowerCase();
  const list = state.tx.filter((t) => FILTERS[activeFilter](t) && matchesSearch(t, query)).sort((a, b) => b.ts - a.ts);

  const thisYear = new Date().getFullYear();
  let html = '';
  let lastMonth = '';
  let shownEarlierLabel = false;

  for (const day of groupByDay(list)) {
    const rows = day.items.map((t) => txRow(t, { timeOnly: true })).join('');

    if (daysAgo(day.ts) < 7) {
      html += `<div class="dh"><span>${dayLabel(day.ts)}</span><span>${day.spent ? '−' + peso(day.spent) : ''}</span></div>${rows}`;
      continue;
    }

    const date = new Date(day.ts);
    const monthKey = `${date.getFullYear()}-${date.getMonth()}`;
    if (monthKey !== lastMonth) {
      const hint = shownEarlierLabel ? '' : '<small>Earlier · tap a day to open it</small>';
      html += `<h3 class="mh">${hint}${MONTHS[date.getMonth()]} ${date.getFullYear()}</h3>`;
      lastMonth = monthKey;
      shownEarlierLabel = true;
    }

    const label =
      date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) +
      (date.getFullYear() !== thisYear ? `, ${date.getFullYear()}` : '');
    const count = day.items.length;
    const open = query || openDays.has(day.key) ? ' open' : '';

    html += `<details class="dd" data-k="${day.key}"${open}>
      <summary>
        <span class="dn"><b>${label}</b><small>${count} item${count === 1 ? '' : 's'}</small></span>
        <span class="dt">${day.spent ? '−' + peso(day.spent) : ''}${day.added ? `<small>+${peso(day.added)}</small>` : ''}</span>
        ${chevron}
      </summary>
      <div class="inner">${rows}</div>
    </details>`;
  }

  $('hist').innerHTML = html || '<p class="empty" style="margin-top:16px">No transactions match.</p>';
}

export function initHistory() {
  $('q').addEventListener('input', renderHistory);

  $('seg').addEventListener('click', (e) => {
    const button = e.target.closest('[data-f]');
    if (!button) return;
    activeFilter = button.dataset.f;
    $$('#seg button').forEach((b) => b.classList.toggle('on', b === button));
    renderHistory();
  });

  // Remember which older days were opened so a redraw keeps them open.
  $('hist').addEventListener(
    'toggle',
    (e) => {
      const key = e.target.dataset?.k;
      if (!key || $('q').value.trim()) return;
      if (e.target.open) openDays.add(key);
      else openDays.delete(key);
    },
    true,
  );
}
