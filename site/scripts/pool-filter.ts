/// <reference lib="dom" />
/**
 * The pool menu of the matches and clubs pages: all pools, or a single one. The choice is kept for the visit
 * (sessionStorage) and shared by both pages; all pools by default. Without JavaScript the menu stays hidden.
 */

const KEY = 'volley37-pool-filter';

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

/** Shows the menu and calls `apply` with the pool chosen ('' for all), first with the saved choice. */
export function poolFilter(apply: (pool: string) => void): void {
  const control = document.querySelector<HTMLDetailsElement>('[data-pool-filter]');
  if (!control) return;
  const buttons = [...control.querySelectorAll<HTMLButtonElement>('button[data-filter]')];
  const label = control.querySelector<HTMLElement>('[data-filter-label]')!;
  const choose = (pool: string): void => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.filter === pool));
    label.textContent = pool ? `Poule ${pool}` : 'Poules';
    apply(pool);
  };
  for (const button of buttons) {
    button.addEventListener('click', () => {
      save(button.dataset.filter ?? '');
      choose(button.dataset.filter ?? '');
      control.open = false;
    });
  }
  control.hidden = false;
  const initial = saved();
  choose(buttons.some((button) => button.dataset.filter === initial) ? initial : '');
}
