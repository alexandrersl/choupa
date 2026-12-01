/// <reference lib="dom" />
/**
 * Display of the matches page: cards (default), list (wide screens) or calendar. The choice is kept
 * in the browser and applied before the first paint by the layout's inline script, through
 * `data-matches-view` on the root element; a link to a given day (#jour-…) shows that day instead.
 * The calendar is loaded on first use. Without JavaScript the page shows the cards.
 */
type View = 'cards' | 'list' | 'calendar';

const KEY = 'volley37-matches-view';
const root = document.documentElement;
const switcher = document.querySelector<HTMLElement>('[data-view-switch]');
const slot = document.querySelector<HTMLElement>('[data-calendar-slot]');
/** Below this width the list does not fit: the stylesheet shows the cards instead (same breakpoint). */
const narrow = window.matchMedia('(max-width: 47.99rem)');

function current(): View {
  const view = root.dataset.matchesView;
  return view === 'list' || view === 'calendar' ? view : 'cards';
}

function apply(view: View, persist: boolean): void {
  if (view === 'cards') delete root.dataset.matchesView;
  else root.dataset.matchesView = view;
  const shown = view === 'list' && narrow.matches ? 'cards' : view;
  for (const button of switcher?.querySelectorAll<HTMLButtonElement>('[data-view-choice]') ?? []) {
    button.setAttribute('aria-pressed', String(button.dataset.viewChoice === shown));
  }
  if (persist) {
    try {
      if (view === 'cards') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, view);
    } catch {
      // Private browsing: the choice lasts for this page only.
    }
  }
  if (view === 'calendar') void loadCalendar();
}

/** Paris day of the visitor's clock: the page itself may have been built the day before. */
const today = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

let calendarLoaded: Promise<void> | undefined;

function loadCalendar(): Promise<void> {
  if (!slot?.dataset.src) return Promise.resolve();
  calendarLoaded ??= fetch(slot.dataset.src)
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.text();
    })
    .then((html) => {
      slot.innerHTML = html;
      setUpCalendar(slot);
      document.dispatchEvent(new Event('volley37:content'));
    })
    .catch(() => {
      calendarLoaded = undefined;
      slot.innerHTML = '<p class="empty">Impossible d’afficher le calendrier pour le moment. <a href="">Réessayer</a></p>';
    });
  return calendarLoaded;
}

function setUpCalendar(container: HTMLElement): void {
  const months = [...container.querySelectorAll<HTMLElement>('[data-month]')];
  if (months.length === 0) return;
  const day = today();
  for (const cell of container.querySelectorAll<HTMLElement>(`[data-day="${day}"]`)) cell.classList.add('is-today');

  const selectDay = (month: HTMLElement, wanted: string | null): void => {
    const cells = [...month.querySelectorAll<HTMLButtonElement>('[data-select-day]')];
    const chosen =
      cells.find((c) => c.dataset.selectDay === wanted) ??
      cells.find((c) => (c.dataset.selectDay ?? '') >= day) ??
      cells.at(-1);
    for (const cell of cells) cell.setAttribute('aria-pressed', String(cell === chosen));
    for (const detail of month.querySelectorAll<HTMLElement>('[data-day-detail]')) {
      detail.hidden = detail.dataset.dayDetail !== chosen?.dataset.selectDay;
    }
  };

  const showMonth = (index: number, wanted: string | null): void => {
    months.forEach((month, i) => (month.hidden = i !== index));
    selectDay(months[index]!, wanted);
  };

  const monthOfToday = (): number => {
    const index = months.findIndex((m) => m.dataset.month === day.slice(0, 7));
    if (index >= 0) return index;
    return day < (months[0]!.dataset.month ?? '') ? 0 : months.length - 1;
  };

  let shown = monthOfToday();
  showMonth(shown, day);

  container.addEventListener('click', (event) => {
    const target = event.target as Element;
    const step = target.closest<HTMLButtonElement>('[data-month-step]');
    if (step) {
      shown = Math.min(months.length - 1, Math.max(0, shown + Number(step.dataset.monthStep)));
      showMonth(shown, null);
      months[shown]!.querySelector<HTMLButtonElement>(`[data-month-step="${step.dataset.monthStep}"]:not(:disabled)`)?.focus();
      return;
    }
    if (target.closest('[data-calendar-today]')) {
      shown = monthOfToday();
      showMonth(shown, day);
      return;
    }
    const cell = target.closest<HTMLButtonElement>('[data-select-day]');
    if (cell) selectDay(months[shown]!, cell.dataset.selectDay ?? null);
  });
}

if (switcher) {
  switcher.hidden = false;
  switcher.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-view-choice]');
    if (button) apply(button.dataset.viewChoice as View, true);
  });
  apply(current(), false);
  narrow.addEventListener('change', () => apply(current(), false));
}
