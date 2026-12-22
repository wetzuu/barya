import { state } from '../store.js';
import { escapeHtml, MONTHS, peso, pesoShort, round2 } from '../format.js';
import { $, $$, reducedMotion } from '../ui.js';

let viewMonth = currentMonth();
let monthData = null;
let chartGeometry = null;
let selectedDay = -1;

function currentMonth() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function summarize(year, month) {
  const days = new Date(year, month + 1, 0).getDate();
  const perDay = Array(days).fill(0);
  const countPerDay = Array(days).fill(0);
  const byItem = {};
  let added = 0;
  let spent = 0;
  let setAside = 0;

  for (const t of state.tx) {
    const d = new Date(t.ts);
    if (d.getFullYear() !== year || d.getMonth() !== month) continue;
    if (t.kind === 'in') added += t.amt;
    else if (t.kind === 'save') setAside += t.amt;
    else if (t.kind === 'unsave') setAside -= t.amt;
    else {
      spent += t.amt;
      perDay[d.getDate() - 1] += t.amt;
      countPerDay[d.getDate() - 1]++;
      const key = t.title.trim().toLowerCase();
      byItem[key] ??= { name: t.title, icon: t.icon, total: 0, count: 0 };
      byItem[key].total += t.amt;
      byItem[key].count++;
    }
  }

  const now = new Date();
  const isCurrent = year === now.getFullYear() && month === now.getMonth();
  const isFuture = new Date(year, month, 1) > now;
  return {
    days,
    perDay: perDay.map(round2),
    countPerDay,
    byItem,
    added: round2(added),
    spent: round2(spent),
    setAside: round2(setAside),
    daysElapsed: isCurrent ? now.getDate() : isFuture ? 0 : days,
    isCurrent,
  };
}

export function renderInsights(animate = false) {
  const m = (monthData = summarize(viewMonth.year, viewMonth.month));
  hideTooltip();

  $('mLabel').textContent = `${MONTHS[viewMonth.month]} ${viewMonth.year}`;
  $('mNext').disabled = m.isCurrent || new Date(viewMonth.year, viewMonth.month, 1) > new Date();
  $('mSpent').textContent = peso(m.spent);

  const peak = m.perDay.indexOf(Math.max(...m.perDay));
  $('mPeak').textContent = m.spent
    ? `${MONTHS[viewMonth.month].slice(0, 3)} ${peak + 1} · ${peso(m.perDay[peak])}`
    : 'None yet';

  const remaining = round2(m.added - m.spent - m.setAside);
  const average = m.daysElapsed ? Math.round(m.spent / m.daysElapsed) : 0;
  $('stats').innerHTML = [
    ['Money added', peso(m.added)],
    ['Total spent', peso(m.spent)],
    ['Remaining', `<span class="${remaining < 0 ? 'neg' : ''}">${peso(remaining)}</span>`],
    ['Avg daily spend', peso(average)],
  ]
    .map(([label, value]) => `<div><p>${label}</p><b>${value}</b></div>`)
    .join('');

  const used = m.added ? Math.round((m.spent / m.added) * 100) : 0;
  let meter = m.added
    ? `<div class="meter"><i style="width:${Math.min(100, used)}%;${used > 100 ? 'background:var(--terra)' : ''}"></i></div>
       <p class="mut sm" style="margin-top:8px">${used}% of the money added this month is spent${m.isCurrent ? ` · day ${m.daysElapsed} of ${m.days}` : ''}</p>`
    : '<p class="mut sm" style="margin-top:12px">No money added this month.</p>';
  if (m.setAside) {
    meter += `<p class="mut sm" style="margin-top:6px">${peso(Math.abs(m.setAside))} ${m.setAside > 0 ? 'set aside into' : 'taken out of'} savings goals</p>`;
  }
  $('meter').innerHTML = meter;

  const topItems = Object.values(m.byItem)
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);
  $('brk').innerHTML =
    topItems
      .map((item, i) => {
        const share = m.spent ? (item.total / m.spent) * 100 : 0;
        return `<div class="br">
          <div class="brh">
            <span><span aria-hidden="true">${escapeHtml(item.icon || '🪙')}</span>${escapeHtml(item.name)} <span class="mut sm">${item.count}×</span></span>
            <b>${peso(item.total)} <span class="mut sm">${Math.round(share)}%</span></b>
          </div>
          <div class="bar"><i style="width:${share}%;${i ? '' : 'background:var(--terra)'}"></i></div>
        </div>`;
      })
      .join('') || '<p class="mut sm" style="margin-top:10px">No spending this month.</p>';

  const chart = $('chart');
  if (animate && !reducedMotion.matches) {
    chart.classList.add('anim');
    setTimeout(() => chart.classList.remove('anim'), 1200);
  }
  drawChart();
}

/** Round an axis step up to 1, 2, 2.5 or 5 × a power of ten. */
function niceStep(x) {
  if (x <= 0) return 100;
  const power = 10 ** Math.floor(Math.log10(x));
  const f = x / power;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * power;
}

function drawChart() {
  const svg = $('chart');
  const m = monthData;
  if (!m || $('v-insights').hidden) return;

  const width = Math.max(260, svg.clientWidth);
  const height = 200;
  const left = 40,
    right = 6,
    top = 14,
    bottom = 26;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const slot = plotW / m.days;
  const barW = Math.max(3, slot * 0.62);
  const step = niceStep(Math.max(...m.perDay) / 3);
  const max = step * 3;
  const today = m.isCurrent ? new Date().getDate() : 0;
  chartGeometry = { left, top, plotH, slot, max, width };

  let out = '';
  for (let k = 0; k <= 3; k++) {
    const y = top + plotH - (plotH * k) / 3;
    out += `<line x1="${left}" x2="${width - right}" y1="${y}" y2="${y}" class="gl"/>`;
    out += `<text x="${left - 6}" y="${y + 4}" class="yl">${pesoShort(step * k)}</text>`;
  }

  m.perDay.forEach((value, i) => {
    const x = left + slot * i + (slot - barW) / 2;
    const h = (value / max) * plotH;
    if (value > 0) {
      out += `<rect x="${x}" y="${top + plotH - h}" width="${barW}" height="${h}" rx="${Math.min(4, barW / 2)}" class="b${i + 1 === today ? ' td' : ''}" data-b="${i}" style="animation-delay:${i * 14}ms"/>`;
    } else if (!m.isCurrent || i < today) {
      out += `<rect x="${x}" y="${top + plotH - 2}" width="${barW}" height="2" rx="1" class="z"/>`;
    }
  });

  for (const d of new Set([1, 5, 10, 15, 20, 25, m.days])) {
    if (d === 25 && m.days - 25 < 3) continue;
    out += `<text x="${left + slot * (d - 0.5)}" y="${height - 7}" class="xl">${d}</text>`;
  }

  if (m.daysElapsed && m.spent) {
    const avg = m.spent / m.daysElapsed;
    const y = top + plotH - (avg / max) * plotH;
    out += `<line x1="${left}" x2="${width - right}" y1="${y}" y2="${y}" class="avg"/>`;
    out += `<text x="${width - right}" y="${y - 5}" class="al">avg ${pesoShort(avg)}</text>`;
  }

  // Invisible full-height targets so thin bars are easy to tap.
  m.perDay.forEach((_, i) => {
    out += `<rect x="${left + slot * i}" y="0" width="${slot}" height="${height}" class="hit" data-i="${i}"/>`;
  });

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.innerHTML = out;
  if (selectedDay >= 0) showTooltip(selectedDay);
}

function showTooltip(i) {
  const m = monthData;
  const g = chartGeometry;
  const tip = $('tip');
  if (!m || !g) return;
  selectedDay = i;

  $$('#chart .sel').forEach((b) => b.classList.remove('sel'));
  $('chart').querySelector(`[data-b="${i}"]`)?.classList.add('sel');

  const date = new Date(viewMonth.year, viewMonth.month, i + 1);
  const count = m.countPerDay[i];
  tip.innerHTML = `<small>${date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</small>
    <b>${peso(m.perDay[i])}</b><small>${count} item${count === 1 ? '' : 's'}</small>`;
  tip.hidden = false;

  const x = g.left + g.slot * (i + 0.5);
  const barTop = g.top + g.plotH - (m.perDay[i] / g.max) * g.plotH;
  tip.style.left = Math.max(0, Math.min(g.width - tip.offsetWidth, x - tip.offsetWidth / 2)) + 'px';
  tip.style.top = Math.max(-10, barTop - tip.offsetHeight - 10) + 'px';
}

function hideTooltip() {
  selectedDay = -1;
  $('tip').hidden = true;
  $$('#chart .sel').forEach((b) => b.classList.remove('sel'));
}

function shiftMonth(delta) {
  const d = new Date(viewMonth.year, viewMonth.month + delta, 1);
  viewMonth = { year: d.getFullYear(), month: d.getMonth() };
  renderInsights(true);
}

export function resetToCurrentMonth() {
  viewMonth = currentMonth();
}

export function initInsights() {
  const chart = $('chart');
  const pickDay = (e) => {
    const i = e.target.dataset?.i;
    if (i !== undefined) showTooltip(+i);
  };
  chart.addEventListener('pointerover', pickDay);
  chart.addEventListener('pointerdown', pickDay);
  chart.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') hideTooltip();
  });
  document.addEventListener('pointerdown', (e) => {
    if (selectedDay >= 0 && !e.target.closest('#chart')) hideTooltip();
  });
  new ResizeObserver(() => drawChart()).observe(chart);

  $('mPrev').onclick = () => shiftMonth(-1);
  $('mNext').onclick = () => shiftMonth(1);
}
