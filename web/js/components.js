import { state } from './store.js';
import { goalById } from './budget.js';
import { escapeHtml, peso, timeOf, when } from './format.js';

/** One transaction as a tappable card. */
export function txRow(t, { timeOnly = false } = {}) {
  const goal = t.goal ? goalById(t.goal) : null;
  let detail = timeOnly ? timeOf(t.ts) : when(t.ts);
  let tint = '#E8836B';
  let icon = t.icon;
  let amount;

  if (t.kind === 'in') {
    tint = '#8BA88E';
    icon ||= '💰';
    amount = '+' + peso(t.amt);
  } else if (t.kind === 'out') {
    icon ||= '🪙';
    amount = '−' + peso(t.amt);
  } else {
    const into = t.kind === 'save';
    tint = goal?.color || '#E2B06A';
    icon ||= into ? '🫙' : '↩️';
    detail = `${into ? 'Into' : 'From'} ${goal?.name || 'a goal'} · ${detail}`;
    amount = (into ? '−' : '+') + peso(t.amt);
  }

  return `<button class="tx" data-tx="${escapeHtml(t.id)}">
    <span class="ic" style="--c:${escapeHtml(tint)}">${escapeHtml(icon)}</span>
    <span class="tm"><b>${escapeHtml(t.title)}</b><small>${escapeHtml(detail)}</small></span>
    <span class="amt ${t.kind}">${amount}</span>
  </button>`;
}

export const shortcutChips = () =>
  state.cuts
    .map(
      (c) => `<button class="chip" data-cut="${escapeHtml(c.id)}">
        <span class="em">${escapeHtml(c.icon)}</span>${escapeHtml(c.name)} <b>${peso(c.amt)}</b>
      </button>`,
    )
    .join('') + '<button class="chip add" data-custom="1">+ Custom</button>';

export const shortcutRows = () =>
  state.cuts
    .map(
      (c) => `<div class="mrow">
        <span class="ic">${escapeHtml(c.icon || '🪙')}</span>
        <span class="tm"><b>${escapeHtml(c.name)}</b><small>${peso(c.amt)}</small></span>
        <button class="mini" data-ecut="${escapeHtml(c.id)}">Edit</button>
        <button class="mini del" data-dcut="${escapeHtml(c.id)}">Delete</button>
      </div>`,
    )
    .join('') || '<p class="empty">No shortcuts yet.</p>';
