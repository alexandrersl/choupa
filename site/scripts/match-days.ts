/// <reference lib="dom" />
/**
 * Matches page, day by day. The day bar holds every day of the season and scrolls sideways; choosing a day
 * (bar, calendar, links between days, swipe) shows its matches, loading its week (/matchs/jours/<monday>/)
 * when the page does not have it. The pool menu (pool-filter.ts) applies to the lists, the day bar and the calendar.
 * Without JavaScript every day in the page is shown and the other days link to the page of their week.
 */
import { parisDay } from '../lib/dates.ts';
import { dayFigure, dayLabel } from '../lib/match-days.ts';
import { poolFilter } from './pool-filter.ts';

const root = document.querySelector<HTMLElement>('[data-match-days]');

if (root) {
  const builtOn = root.dataset.today ?? '';
  const today = 'liveToday' in root.dataset ? parisDay(new Date()) : builtOn;
  const panelsBox = root.querySelector<HTMLElement>('[data-day-panels]')!;
  const status = root.querySelector<HTMLElement>('[data-day-status]')!;
  const bar = root.querySelector<HTMLElement>('.chips-bar')!;
  const strip = root.querySelector<HTMLElement>('.chips-days')!;
  const chips = [...strip.querySelectorAll<HTMLAnchorElement>('a.chip-day')];
  const calendar = root.querySelector<HTMLDialogElement>('dialog[data-calendar]')!;
  const calendarDays = [...calendar.querySelectorAll<HTMLAnchorElement>('a.cal-day')];
  const panels = (): HTMLElement[] => [...panelsBox.querySelectorAll<HTMLElement>('[data-panel]')];
  const panelOf = (day: string): HTMLElement | null => document.getElementById(`jour-${day}`);
  const loads = new Map<string, Promise<void>>();
  let current = '';
  let pool = '';

  /**
   * Brings the top of a day just under the sticky bar when it is out of sight above it, and moves the focus
   * to its title, so that a keyboard or screen reader goes on from the day chosen away from the bar.
   */
  const reveal = (panel: HTMLElement | null): void => {
    const gap = panel ? panel.getBoundingClientRect().top - bar.getBoundingClientRect().bottom : 0;
    if (gap < 0) window.scrollBy({ top: gap });
    const title = panel?.querySelector<HTMLElement>('.day-title');
    if (title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  };

  /** Shows the chosen pool in the lists of the days in the page, also those loaded later. */
  const filterLists = (): void => {
    for (const group of panelsBox.querySelectorAll<HTMLElement>('[data-pool-group]')) {
      group.hidden = pool !== '' && group.dataset.poolGroup !== pool;
    }
    for (const panel of panels()) {
      const note = panel.querySelector<HTMLElement>('[data-pool-empty]');
      if (!note) continue;
      note.hidden = !!panel.querySelector('.pool-group:not([hidden]) .match:not(.is-moved)');
      note.textContent = `Pas de match de la poule ${pool} ce jour-là.`;
    }
  };

  const applyFilter = (value: string): void => {
    pool = value;
    if (pool) root.dataset.filter = pool;
    else delete root.dataset.filter;
    filterLists();
    const count = (pools: string | undefined): number => (pools ?? '').split(' ').filter((p) => p && (!pool || p === pool)).length;
    for (const link of [...chips, ...calendarDays]) {
      const day = link.dataset.gotoDay ?? '';
      const matches = count(link.dataset.pools);
      const missing = count(link.dataset.missing);
      link.setAttribute('aria-label', dayLabel(day, today, matches, missing));
      link.classList.toggle('is-empty', matches === 0);
      const figure = link.querySelector('.chip-count');
      if (figure) figure.textContent = dayFigure(day, today, matches, missing);
    }
  };

  /** Adds the days of a loaded week to the page, in date order, hidden until chosen. */
  const insert = (html: string): void => {
    const template = document.createElement('template');
    template.innerHTML = html;
    for (const panel of template.content.querySelectorAll<HTMLElement>('[data-panel]')) {
      if (document.getElementById(panel.id)) continue;
      panel.hidden = true;
      panelsBox.insertBefore(panel, panels().find((other) => other.id > panel.id) ?? null);
    }
    filterLists();
    document.dispatchEvent(new Event('volley37:content'));
  };

  const load = (week: string): Promise<void> => {
    let loading = loads.get(week);
    if (!loading) {
      loading = fetch(`${root.dataset.fragments}${week}/`)
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status));
          return response.text();
        })
        .then(insert);
      loading.catch(() => loads.delete(week));
      loads.set(week, loading);
    }
    return loading;
  };

  const select = async (day: string, options: { scroll?: ScrollBehavior; updateUrl?: boolean } = {}): Promise<void> => {
    const chip = chips.find((c) => c.dataset.gotoDay === day);
    if (!chip) return;
    current = day;
    for (const c of chips) {
      if (c === chip) c.setAttribute('aria-current', 'true');
      else c.removeAttribute('aria-current');
    }
    for (const cell of calendarDays) cell.classList.toggle('is-selected', cell.dataset.gotoDay === day);
    strip.scrollTo({ left: chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2, behavior: options.scroll ?? 'smooth' });
    if (options.updateUrl !== false) history.replaceState(null, '', `#jour-${day}`);

    let panel = panelOf(day);
    if (!panel) {
      for (const other of panels()) other.hidden = true;
      status.textContent = 'Chargement des matchs…';
      status.hidden = false;
      try {
        await load(chip.dataset.week ?? '');
      } catch {
        if (current === day) status.textContent = 'Impossible de charger les matchs de ce jour. Vérifiez la connexion et réessayez.';
        return;
      }
      if (current !== day) return;
      panel = panelOf(day);
      if (!panel) {
        status.textContent = 'Pas de match ce jour-là.';
        return;
      }
    }
    status.hidden = true;
    for (const other of panels()) other.hidden = other !== panel;
  };

  // Every link to a day (bar, calendar, "next matches", moved match) shows it in place.
  root.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-goto-day]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const day = link.dataset.gotoDay ?? '';
    const elsewhere = !strip.contains(link);
    if (calendar.open) calendar.close();
    void select(day).then(() => {
      if (elsewhere) reveal(panelOf(day));
    });
  });

  // Calendar: opens on the month of the day shown.
  root.querySelector('[data-open-calendar]')!.addEventListener('click', () => {
    calendar.showModal();
    calendar.querySelector<HTMLElement>(`[data-month="${current.slice(0, 7)}"]`)?.scrollIntoView({ block: 'start' });
  });
  calendar.querySelector('[data-close-calendar]')!.addEventListener('click', () => calendar.close());
  calendar.querySelector('[data-calendar-today]')?.addEventListener('click', () => {
    calendar.close();
    const day = chips.find((chip) => (chip.dataset.gotoDay ?? '') >= today)?.dataset.gotoDay;
    if (day) void select(day).then(() => reveal(panelOf(day)));
  });
  calendar.addEventListener('click', (event) => {
    if (event.target === calendar) calendar.close();
  });

  // A mouse wheel scrolls the bar sideways.
  strip.addEventListener(
    'wheel',
    (event) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      strip.scrollLeft += event.deltaY;
    },
    { passive: false },
  );

  // Arrows, for a mouse: scroll the bar by most of its width.
  for (const arrow of root.querySelectorAll<HTMLButtonElement>('[data-strip-scroll]')) {
    arrow.addEventListener('click', () => strip.scrollBy({ left: Number(arrow.dataset.stripScroll) * strip.clientWidth * 0.8, behavior: 'smooth' }));
  }

  // A clear horizontal swipe over the list shows the previous or next day.
  let start: { x: number; y: number } | null = null;
  panelsBox.addEventListener(
    'touchstart',
    (event) => {
      const touch = event.touches[0];
      start = event.touches.length === 1 && touch ? { x: touch.clientX, y: touch.clientY } : null;
    },
    { passive: true },
  );
  panelsBox.addEventListener('touchend', (event) => {
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    const index = chips.findIndex((chip) => chip.dataset.gotoDay === current);
    const target = chips[index + (dx < 0 ? 1 : -1)];
    if (index < 0 || !target) return;
    const day = target.dataset.gotoDay ?? '';
    void select(day).then(() => reveal(panelOf(day)));
  });

  // A page built the day before: today's mark moves to the visitor's day, and the page opens on it or on the next day shown.
  let opening = root.dataset.opening ?? '';
  if (today !== builtOn) {
    const weekday = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'short' });
    for (const chip of chips) {
      const day = chip.dataset.gotoDay ?? '';
      chip.classList.toggle('is-today', day === today);
      const label = chip.querySelector('.chip-weekday');
      if (label) label.textContent = day === today ? 'Auj.' : weekday.format(new Date(`${day}T12:00:00Z`));
    }
    for (const cell of calendar.querySelectorAll<HTMLElement>('.cal-day')) {
      cell.classList.toggle('is-today', (cell.dataset.gotoDay ?? cell.dataset.day) === today);
    }
    opening = (chips.find((chip) => (chip.dataset.gotoDay ?? '') >= today) ?? chips.at(-1))?.dataset.gotoDay ?? opening;
  }

  for (const el of root.querySelectorAll<HTMLElement>('[data-open-calendar], [data-strip-scroll]')) el.hidden = false;
  poolFilter(applyFilter);
  const asked = /^#jour-(\d{4}-\d{2}-\d{2})$/.exec(location.hash)?.[1];
  void select(asked && chips.some((c) => c.dataset.gotoDay === asked) ? asked : opening, {
    scroll: 'instant',
    updateUrl: false,
  });
}
