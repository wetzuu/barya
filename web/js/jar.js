import { escapeHtml } from './format.js';

// Glass jar outline (viewBox 0 0 100 122). The fill is clipped to this shape.
const BODY =
  'M30 26H70Q76 26 78 32L80 38Q88 44 88 56V104Q88 118 74 118H26Q12 118 12 104V56Q12 44 20 38L22 32Q24 26 30 26Z';
const WAVE = 'M-50 26' + ' q6.25 -3.5 12.5 0 t12.5 0'.repeat(8) + ' V130 H-50Z';
const BODY_HEIGHT = 92;
const COOKIES = [
  [30, 104],
  [52, 108],
  [72, 102],
  [40, 88],
  [64, 86],
  [28, 70],
  [52, 68],
  [72, 62],
  [40, 48],
  [62, 44],
];

const cookieMarkup = COOKIES.map(
  ([x, y]) =>
    `<circle cx="${x}" cy="${y}" r="7" fill="#fff" opacity=".24"/>` +
    `<circle cx="${x - 2}" cy="${y - 1.5}" r="1.3" fill="#3E342E" opacity=".22"/>` +
    `<circle cx="${x + 2.5}" cy="${y + 2}" r="1.1" fill="#3E342E" opacity=".22"/>`,
).join('');

// Remember each jar's last level so a redraw animates from there instead of from empty.
const lastLevel = new Map();
let clipCounter = 0;

/** Returns jar SVG markup. `fill` is 0–1. Call animateJars() after inserting it. */
export function jarSvg(key, color, fill) {
  const from = lastLevel.get(key) ?? 0;
  lastLevel.set(key, fill);
  const clipId = `jar-clip-${++clipCounter}`;

  return `<svg class="jar" viewBox="0 0 100 122" aria-hidden="true">
    <defs><clipPath id="${clipId}"><path d="${BODY}"/></clipPath></defs>
    <path d="${BODY}" class="glass"/>
    <g clip-path="url(#${clipId})">
      <g class="fill" data-y="${(1 - fill) * BODY_HEIGHT}" style="transform:translateY(${(1 - from) * BODY_HEIGHT}px)">
        <path class="wave" d="${WAVE}" fill="${escapeHtml(color)}" opacity=".9"/>${cookieMarkup}
      </g>
    </g>
    <path d="${BODY}" class="rim"/>
    <path d="M21 58Q19 80 21 100" class="hl"/>
    <rect x="28" y="17" width="44" height="11" rx="3" class="neck"/>
    <rect x="32" y="3" width="36" height="16" rx="5" class="cork"/>
    <path d="M38 9h24M38 14h24" class="ck"/>
  </svg>`;
}

/** Slide every jar under `root` to its new level. */
export function animateJars(root) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      root.querySelectorAll('.fill').forEach((g) => {
        g.style.transform = `translateY(${g.dataset.y}px)`;
      });
    }),
  );
}
