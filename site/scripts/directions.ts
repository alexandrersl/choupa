/// <reference lib="dom" />
/**
 * Directions menus (details.directions): only one open at a time, closed by a tap elsewhere or Escape.
 * On Android, the "other app" choice (geo: link) is shown.
 */
if (/android/i.test(navigator.userAgent)) document.documentElement.classList.add('is-android');

const openMenus = (): HTMLDetailsElement[] => [...document.querySelectorAll<HTMLDetailsElement>('details.directions[open]')];

document.addEventListener(
  'toggle',
  (event) => {
    const menu = event.target;
    if (menu instanceof HTMLDetailsElement && menu.matches('.directions') && menu.open) {
      for (const other of openMenus()) if (other !== menu) other.open = false;
    }
  },
  true,
);

document.addEventListener('click', (event) => {
  for (const menu of openMenus()) if (!menu.contains(event.target as Node)) menu.open = false;
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  for (const menu of openMenus()) {
    menu.open = false;
    menu.querySelector('summary')?.focus();
  }
});
