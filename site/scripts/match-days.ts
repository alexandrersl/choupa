/// <reference lib="dom" />
/**
 * Matches page, day by day: showing a single pool (kept for the visit in sessionStorage; all pools by
 * default) and swiping between days on touch screens. Without JavaScript every pool is shown.
 */
import { dayFigure, dayLabel } from '../lib/match-days.ts';

const KEY = 'volley37-pool-filter';
const root = document.querySelector<HTMLElement>('[data-match-days]');

function saved(): string {
  try {
    return sessionStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

function save(pool: string): void {
  try {
    if (pool) sessionStorage.setItem(KEY, pool);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Private browsing: the choice lasts for this page only.
  }
}

if (root) {
  const today = root.dataset.today ?? '';
  const filter = root.querySelector<HTMLElement>('[data-pool-filter]')!;
  const buttons = [...filter.querySelectorAll<HTMLButtonElement>('button[data-pool]')];
  const chips = [...root.querySelectorAll<HTMLAnchorElement>('a.chip-day')];

  const show = (pool: string): void => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.pool === pool));
    for (const group of root.querySelectorAll<HTMLElement>('[data-pool-group]')) {
      group.hidden = pool !== '' && group.dataset.poolGroup !== pool;
    }
    for (const chip of chips) {
      const day = chip.dataset.day ?? '';
      const panel = document.getElementById(chip.hash.slice(1));
      if (!panel) continue;
      const matches = [...panel.querySelectorAll('.pool-group:not([hidden]) .match')];
      const results = matches.filter((match) => match.classList.contains('has-result')).length;
      chip.querySelector('.chip-count')!.textContent = dayFigure(day, today, matches.length, results);
      chip.setAttribute('aria-label', dayLabel(day, today, matches.length, results));
      chip.classList.toggle('is-empty', matches.length === 0);
      const note = panel.querySelector<HTMLElement>('[data-pool-empty]');
      if (note) {
        note.hidden = matches.length > 0;
        note.textContent = `Pas de match de la poule ${pool} ce jour-là.`;
      }
    }
    const waiting = root.querySelector<HTMLElement>('[data-waiting]');
    if (waiting) waiting.hidden = !waiting.querySelector('[data-pool-group]:not([hidden])');
  };

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const pool = button.dataset.pool ?? '';
      save(pool);
      show(pool);
    });
  }
  filter.hidden = false;
  const pool = saved();
  show(buttons.some((button) => button.dataset.pool === pool) ? pool : '');

  // A clear horizontal swipe over the day shows the previous or next day, like a tap on its chip.
  const panels = root.querySelector<HTMLElement>('[data-day-panels]')!;
  const bar = root.querySelector<HTMLElement>('.chips-bar')!;
  let start: { x: number; y: number } | null = null;
  panels.addEventListener(
    'touchstart',
    (event) => {
      const touch = event.touches[0];
      start = event.touches.length === 1 && touch ? { x: touch.clientX, y: touch.clientY } : null;
    },
    { passive: true },
  );
  panels.addEventListener('touchend', (event) => {
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    const current = chips.findIndex((chip) => chip.getAttribute('aria-current') === 'true');
    const target = chips[current + (dx < 0 ? 1 : -1)];
    if (current < 0 || !target) return;
    target.click();
    const panel = document.getElementById(target.hash.slice(1));
    const gap = panel ? panel.getBoundingClientRect().top - bar.getBoundingClientRect().bottom : 0;
    if (gap < 0) window.scrollBy({ top: gap });
  });
}
