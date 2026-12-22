export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

export const uid = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 8);
export const round2 = (n) => Math.round(n * 100) / 100;
export const pad2 = (n) => String(n).padStart(2, '0');

/** ₱1,234 or ₱1,234.50. Negative amounts get a real minus sign. */
export function peso(n) {
  const abs = round2(Math.abs(n));
  const digits = abs.toLocaleString('en-PH', {
    minimumFractionDigits: abs % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return (n < -0.004 ? '−' : '') + '₱' + digits;
}

/** Compact form for chart axes: ₱500, ₱1.5k */
export const pesoShort = (v) => '₱' + (v >= 1000 ? round2(v / 1000) + 'k' : Math.round(v));

export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export const isToday = (ts) => dayKey(ts) === dayKey(Date.now());

/** Value for <input type="datetime-local"> in local time. */
export function toInputValue(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export const timeOf = (ts) => new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export function dayLabel(ts) {
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const key = dayKey(ts);
  if (key === dayKey(now)) return 'Today';
  if (key === dayKey(yesterday)) return 'Yesterday';
  return new Date(ts).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function when(ts) {
  const label = dayLabel(ts);
  return (label === 'Today' ? '' : label + ', ') + timeOf(ts);
}
