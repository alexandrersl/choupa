/// <reference lib="dom" />
/**
 * Matches page, day by day: showing a single pool or the followed team's matches (kept for the visit in
 * sessionStorage; everything by default), and swiping between days on touch screens. Without JavaScript
 * every match is shown.
 */
import { dayFigure, dayLabel } from '../lib/match-days.ts';

const KEY = 'volley37-pool-filter';
const MINE = 'mine';
const root = document.querySelector<HTMLElement>('[data-match-days]');

function saved(): string {
  try {
    return sessionStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

function save(value: string): void {
  try {
    if (value) sessionStorage.setItem(KEY, value);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Private browsing: the choice lasts for this page only.
  }
}

if (root) {
  const today = root.dataset.today ?? '';
  const control = root.querySelector<HTMLElement>('[data-match-filter]')!;
  const buttons = [...control.querySelectorAll<HTMLButtonElement>('button[data-filter]')];
  const chips = [...root.querySelectorAll<HTMLAnchorElement>('a.chip-day')];
  // Set by the followed-team script, which may run before or after this one.
  let team = document.documentElement.dataset.team ?? '';
  let current = '';

  const show = (wanted: string): void => {
    const value = (wanted === MINE && !team) || !buttons.some((b) => b.dataset.filter === wanted) ? '' : wanted;
    current = value;
    if (value) root.dataset.filter = value;
    else delete root.dataset.filter;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.filter === value));
    for (const el of control.querySelectorAll<HTMLElement>('[data-mine-only]')) el.hidden = !team;

    for (const row of root.querySelectorAll<HTMLElement>('[data-day-panels] .match')) {
      row.hidden = value === MINE && !(row.dataset.teams ?? '').split(' ').includes(team);
    }
    for (const group of root.querySelectorAll<HTMLElement>('[data-pool-group]')) {
      group.hidden =
        (value !== '' && value !== MINE && group.dataset.poolGroup !== value) || (value === MINE && !group.querySelector('.match:not([hidden])'));
    }
    for (const chip of chips) {
      const day = chip.dataset.day ?? '';
      const panel = document.getElementById(chip.hash.slice(1));
      if (!panel) continue;
      const matches = [...panel.querySelectorAll<HTMLElement>('.pool-group:not([hidden]) .match:not([hidden], .is-moved)')];
      const missing = matches.filter((match) => 'missingResult' in match.dataset).length;
      chip.querySelector('.chip-count')!.textContent = dayFigure(day, today, matches.length, missing);
      chip.setAttribute('aria-label', dayLabel(day, today, matches.length, missing));
      chip.classList.toggle('is-empty', matches.length === 0);
      const note = panel.querySelector<HTMLElement>('[data-pool-empty]');
      if (note) {
        note.hidden = matches.length > 0;
        note.textContent = value === MINE ? 'Pas de match de votre équipe ce jour-là.' : `Pas de match de la poule ${value} ce jour-là.`;
      }
    }
  };

  for (const button of buttons) {
    button.addEventListener('click', () => {
      save(button.dataset.filter ?? '');
      show(button.dataset.filter ?? '');
    });
  }
  document.addEventListener('volley37:team', (event) => {
    team = (event as CustomEvent<string | null>).detail ?? '';
    show(current === '' && saved() === MINE ? MINE : current);
  });
  control.hidden = false;
  show(saved());

  const bar = root.querySelector<HTMLElement>('.chips-bar')!;
  /** Brings the top of a day just under the day bar when it is out of sight above it. */
  const reveal = (panel: HTMLElement | null): void => {
    const gap = panel ? panel.getBoundingClientRect().top - bar.getBoundingClientRect().bottom : 0;
    if (gap < 0) window.scrollBy({ top: gap });
  };
  // Links to another day within the list (next matches, moved match): show it from its top.
  for (const link of root.querySelectorAll<HTMLAnchorElement>('[data-day-panels] a[data-switch]')) {
    link.addEventListener('click', () => requestAnimationFrame(() => reveal(document.getElementById(link.hash.slice(1)))));
  }

  // A clear horizontal swipe over the day shows the previous or next day, like a tap on its chip.
  const panels = root.querySelector<HTMLElement>('[data-day-panels]')!;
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
    reveal(document.getElementById(target.hash.slice(1)));
  });
}
