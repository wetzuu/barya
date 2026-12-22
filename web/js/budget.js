import { state } from './store.js';
import { round2, isToday } from './format.js';

export const goalById = (id) => state.goals.find((g) => g.id === id);

const sumOf = (pick) => round2(state.tx.reduce((sum, t) => sum + pick(t), 0));

export const availableBalance = () => sumOf((t) => (t.kind === 'in' || t.kind === 'unsave' ? t.amt : -t.amt));

export const goalBalance = (id) => sumOf((t) => (t.goal === id ? (t.kind === 'save' ? t.amt : -t.amt) : 0));

export const totalSaved = () => round2(state.goals.reduce((sum, g) => sum + goalBalance(g.id), 0));

export const spentToday = () => sumOf((t) => (t.kind === 'out' && isToday(t.ts) ? t.amt : 0));

/**
 * Today's spending limit: the available balance spread evenly over the days
 * left in the month (today included). What was already spent today is added
 * back first so the limit stays put while you log expenses during the day.
 */
export function dailyBudget(now = new Date()) {
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = daysInMonth - now.getDate() + 1;
  const spent = spentToday();
  const pool = round2(availableBalance() + spent);
  const limit = pool > 0 ? round2(pool / daysLeft) : 0;
  const remaining = round2(limit - spent);
  const fill = limit > 0 ? Math.max(0, Math.min(1, remaining / limit)) : 0;
  return { limit, spent, remaining, daysLeft, fill };
}

export const fillRatio = (value, target) => (target > 0 ? Math.max(0, Math.min(1, value / target)) : value > 0 ? 1 : 0);
