import { state } from '../store.js';
import { availableBalance, dailyBudget, fillRatio, goalBalance, totalSaved } from '../budget.js';
import { escapeHtml, peso } from '../format.js';
import { jarSvg, animateJars } from '../jar.js';
import { $, reducedMotion } from '../ui.js';
import { txRow } from '../components.js';

const DAY_JAR_COLOR = '#E8836B';

const GREETING_ICONS = {
  umaga: `<svg viewBox="0 0 32 32" fill="none" stroke-linecap="round"><circle cx="16" cy="16" r="6.5" fill="#E2B06A"/><g stroke="#E2B06A" stroke-width="2.4"><path d="M16 3.5v3M16 25.5v3M3.5 16h3M25.5 16h3M7.2 7.2l2.1 2.1M22.7 22.7l2.1 2.1M7.2 24.8l2.1-2.1M22.7 9.3l2.1-2.1"/></g></svg>`,
  hapon: `<svg viewBox="0 0 32 32" fill="none" stroke-linecap="round"><path d="M8 21a8 8 0 0 1 16 0z" fill="#E8836B"/><g stroke="#E8836B" stroke-width="2.4"><path d="M16 6.5v3M6.2 11.2l2.1 2.1M25.8 11.2l-2.1 2.1"/></g><path d="M4 24.5h24M9 28h14" stroke="#D47A5E" stroke-width="2.4"/></svg>`,
  gabi: `<svg viewBox="0 0 32 32" fill="none"><path d="M21.5 22.8A10 10 0 0 1 13 6.2a10 10 0 1 0 13.2 13.4 9.9 9.9 0 0 1-4.7 3.2z" fill="#E2B06A"/><path d="M23 5l.9 2.1L26 8l-2.1.9L23 11l-.9-2.1L20 8l2.1-.9z" fill="#E8836B"/><circle cx="27" cy="14" r="1.3" fill="#8BA88E"/></svg>`,
};

export function updateGreeting() {
  const now = new Date();
  const hour = now.getHours();
  const part = hour >= 4 && hour < 12 ? 'umaga' : hour >= 12 && hour < 18 ? 'hapon' : 'gabi';
  $('greet').innerHTML = `Magandang <em>${part}</em>!`;
  $('gIcon').innerHTML = GREETING_ICONS[part];
  $('gDate').textContent = now.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' });
}

// Count the balance up/down instead of jumping to the new number.
let shownBalance = null;
let balanceFrame = 0;

function animateBalance(value) {
  const el = $('total');
  el.classList.toggle('neg', value < 0);
  if (shownBalance === null || reducedMotion.matches) {
    shownBalance = value;
    el.textContent = peso(value);
    return;
  }
  const from = shownBalance;
  const start = performance.now();
  cancelAnimationFrame(balanceFrame);
  const step = (now) => {
    const p = Math.min(1, (now - start) / 650);
    const eased = 1 - (1 - p) ** 3;
    shownBalance = from + (value - from) * eased;
    el.textContent = peso(p < 1 ? Math.round(shownBalance) : value);
    if (p < 1) balanceFrame = requestAnimationFrame(step);
  };
  balanceFrame = requestAnimationFrame(step);
}

function dayJarMarkup(b) {
  const headline = b.remaining < 0 ? `${peso(-b.remaining)} over` : `${peso(b.remaining)} left`;
  const detail =
    b.limit > 0
      ? `of ${peso(b.limit)} today · ${peso(b.spent)} spent`
      : b.spent
        ? `${peso(b.spent)} spent today`
        : 'Add balance to set your daily limit';

  return `${jarSvg('day', DAY_JAR_COLOR, b.fill)}
    <span class="dl">Expenses for the day</span>
    <b class="dv${b.remaining < 0 ? ' neg' : ''}">${headline}</b>
    <small>${detail}</small>
    <span class="tap"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Tap to add an expense</span>`;
}

function goalCard(goal, bump) {
  const saved = goalBalance(goal.id);
  const fill = fillRatio(saved, goal.target);
  return `<button class="jc${bump ? ' bump' : ''}" data-goal="${escapeHtml(goal.id)}" aria-label="${escapeHtml(goal.name)}, ${peso(saved)} saved">
    ${jarSvg('goal-' + goal.id, goal.color, fill)}
    <b class="jn">${escapeHtml(goal.name)}</b>
    <span class="jv">${peso(saved)}</span>
    <small class="mut">of ${peso(goal.target)} · ${Math.round(fill * 100)}%</small>
  </button>`;
}

export function renderHome({ bump } = {}) {
  updateGreeting();
  animateBalance(availableBalance());

  const saved = totalSaved();
  $('totsub').textContent = saved > 0 ? `Plus ${peso(saved)} set aside in savings` : 'Ready to spend';

  const dayJar = $('dayJar');
  dayJar.innerHTML = dayJarMarkup(dailyBudget());
  dayJar.classList.toggle('bump', bump === 'day');
  animateJars(dayJar);

  $('goals').innerHTML =
    state.goals.map((g) => goalCard(g, bump === g.id)).join('') ||
    '<p class="empty" style="grid-column:1/-1">No savings goals. Add one if you want to put money aside.</p>';
  animateJars($('goals'));

  const recent = [...state.tx].sort((a, b) => b.ts - a.ts).slice(0, 5);
  $('recent').innerHTML = recent.map((t) => txRow(t)).join('') || '<p class="empty">Nothing logged yet.</p>';
  $('welcome').hidden = state.tx.length > 0;
}
