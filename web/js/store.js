import { uid, round2 } from './format.js';

const STORAGE_KEY = 'barya.v1';

export const GOAL_COLORS = ['#E2B06A', '#D47A5E', '#8BA88E', '#E8836B', '#C98F9A', '#A3A06A'];

/*
 * Data shape (version 2)
 *   goals: savings goals  { id, name, color, target }
 *   cuts:  quick-add shortcuts { id, name, amt, icon }
 *   tx:    transactions   { id, kind, title, amt, icon, ts, goal? }
 *
 * kind is one of:
 *   in      money added to the available balance
 *   out     an expense
 *   save    moved from the available balance into a goal
 *   unsave  moved from a goal back to the available balance
 */
export const DEFAULT_TITLES = { in: 'Top-up', out: 'Expense', save: 'Set aside', unsave: 'Taken out' };

const defaultGoals = () => [
  { id: 'save', name: 'Savings', color: '#E2B06A', target: 20000 },
  { id: 'emer', name: 'Emergency Fund', color: '#D47A5E', target: 30000 },
];

const defaultShortcuts = () =>
  [
    ['Jeepney', 13, '🚌'],
    ['Tricycle', 20, '🛺'],
    ['Coffee', 80, '☕'],
    ['Lunch', 150, '🍱'],
    ['Load', 99, '📱'],
    ['Palengke', 500, '🥬'],
  ].map(([name, amt, icon]) => ({ id: uid(), name, amt, icon }));

export const emptyState = () => ({ v: 2, goals: defaultGoals(), cuts: defaultShortcuts(), tx: [] });

const text = (value, max) => String(value ?? '').slice(0, max);
const validColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : GOAL_COLORS[0]);
const validAmount = (n) => +n > 0;
const validTime = (ts) => Number.isFinite(+ts);

function cleanShortcuts(list) {
  return (Array.isArray(list) ? list : [])
    .filter((c) => c && validAmount(c.amt))
    .map((c) => ({
      id: text(c.id || uid(), 40),
      name: text(c.name || 'Shortcut', 24),
      amt: round2(+c.amt),
      icon: text(c.icon || '🪙', 8),
    }));
}

function fromVersion2(d) {
  const goals = d.goals
    .filter((g) => g && g.id != null)
    .map((g) => ({
      id: text(g.id, 40),
      name: text(g.name || 'Goal', 24),
      color: validColor(g.color),
      target: Math.max(0, round2(+g.target || 0)),
    }));
  const goalIds = new Set(goals.map((g) => g.id));
  const isMove = (k) => k === 'save' || k === 'unsave';

  const tx = d.tx
    .filter((t) => t && validAmount(t.amt) && validTime(t.ts) && DEFAULT_TITLES[t.kind])
    .filter((t) => !isMove(t.kind) || goalIds.has(String(t.goal)))
    .map((t) => {
      const row = {
        id: text(t.id || uid(), 40),
        kind: t.kind,
        title: text(t.title, 40) || DEFAULT_TITLES[t.kind],
        amt: round2(+t.amt),
        icon: text(t.icon, 8),
        ts: +t.ts,
      };
      if (isMove(t.kind)) row.goal = String(t.goal);
      return row;
    });

  return { v: 2, goals, cuts: cleanShortcuts(d.cuts), tx };
}

/*
 * Version 1 kept money in separate jars. Savings-type jars become goals;
 * everything else folds into the single available balance.
 */
function fromVersion1(d) {
  const looksLikeSavings = (j) => j && (['save', 'emer'].includes(j.id) || /sav|emerg|ipon/i.test(j.name || ''));

  let goals = d.jars.filter(looksLikeSavings).map((j) => ({
    id: text(j.id, 40),
    name: text(j.name || 'Goal', 24),
    color: validColor(j.color),
    target: Math.max(0, round2(+j.goal || 0)),
  }));
  const goalIds = new Set(goals.map((g) => g.id));
  const jarIds = new Set(d.jars.filter(Boolean).map((j) => String(j.id)));
  const tx = [];

  for (const t of d.tx) {
    if (!t || !validAmount(t.amt) || !validTime(t.ts) || !jarIds.has(String(t.jar))) continue;
    const kind = t.kind === 'in' ? 'in' : 'out';
    const jar = String(t.jar);
    const base = {
      title: text(t.title, 40) || DEFAULT_TITLES[kind],
      amt: round2(+t.amt),
      icon: text(t.icon, 8),
      ts: +t.ts,
    };
    const id = text(t.id || uid(), 40);

    if (!goalIds.has(jar)) {
      tx.push({ id, kind, ...base });
    } else if (kind === 'in') {
      // Money went straight into a savings jar: add it, then set it aside.
      tx.push({ id, kind: 'in', ...base });
      tx.push({ id: uid(), kind: 'save', title: 'Set aside', amt: base.amt, icon: '🫙', ts: base.ts + 1, goal: jar });
    } else {
      // Spent from a savings jar: take it out first, then spend it.
      tx.push({ id: uid(), kind: 'unsave', title: 'Taken out', amt: base.amt, icon: '↩️', ts: base.ts - 1, goal: jar });
      tx.push({ id, kind: 'out', ...base });
    }
  }

  if (!goals.length) goals = defaultGoals();
  return { v: 2, goals, cuts: cleanShortcuts(d.cuts), tx };
}

/** Accepts saved data or a backup from any version and returns clean version 2 data. */
export function normalize(d) {
  if (Array.isArray(d?.goals) && Array.isArray(d?.tx)) return fromVersion2(d);
  if (Array.isArray(d?.jars) && Array.isArray(d?.tx)) return fromVersion1(d);
  throw new Error('Not Barya data');
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    // Early test builds shipped sample data flagged with `demo`; start those fresh.
    if (saved && !saved.demo) return normalize(saved);
  } catch {
    /* fall through to a fresh start */
  }
  return emptyState();
}

export let state = load();

export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or unavailable */
  }
}

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);

/** Save and let every screen redraw. `opts.bump` names a jar to wiggle. */
export function commit(opts = {}) {
  save();
  listeners.forEach((fn) => fn(opts));
}

export function replaceState(next) {
  state = next;
  commit();
}

/** Take a snapshot before a change; the returned function puts it back (for Undo). */
export function undoPoint() {
  const copy = JSON.stringify(state);
  return () => replaceState(JSON.parse(copy));
}

save();
