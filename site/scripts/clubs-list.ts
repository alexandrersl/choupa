/// <reference lib="dom" />
/**
 * Clubs page: the pool menu (pool-filter.ts) and the search keep the matching teams, with their clubs and towns;
 * the clubs are listed by town (as on the source site) or by name.
 */
import { clubsCount } from '../lib/views.ts';
import { poolFilter } from './pool-filter.ts';

const list = document.querySelector<HTMLElement>('[data-club-list]');
const comparable = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

if (list) {
  const count = document.querySelector<HTMLElement>('[data-clubs-count]')!;
  const empty = list.querySelector<HTMLElement>('[data-clubs-empty]')!;
  const tools = document.querySelector<HTMLElement>('[data-club-tools]')!;
  const search = tools.querySelector<HTMLInputElement>('[data-club-search]')!;
  const sortButtons = [...tools.querySelectorAll<HTMLButtonElement>('[data-club-sort]')];
  const sortMenu = tools.querySelector<HTMLDetailsElement>('[data-club-sort-menu]')!;
  const sortLabel = sortMenu.querySelector<HTMLElement>('[data-club-sort-label]')!;
  const towns = [...list.querySelectorAll<HTMLElement>('[data-town-group]')];
  const clubs = [...list.querySelectorAll<HTMLElement>('[data-club-group]')];
  const flat = document.createElement('section');
  flat.className = 'town club-flat';
  flat.setAttribute('aria-label', 'Clubs par nom');
  flat.hidden = true;
  list.insertBefore(flat, empty);
  let pool = '';
  let order: 'town' | 'name' = 'town';

  const apply = (): void => {
    const words = comparable(search.value).split(/\s+/).filter(Boolean);
    if (pool) list.dataset.filter = pool;
    else delete list.dataset.filter;
    for (const club of clubs) {
      const found = words.every((word) => (club.dataset.search ?? '').includes(word));
      for (const team of club.querySelectorAll<HTMLElement>('[data-pool]')) team.hidden = !found || (pool !== '' && team.dataset.pool !== pool);
      club.hidden = !club.querySelector('[data-pool]:not([hidden])');
    }
    for (const town of towns) town.hidden = !town.querySelector('[data-club-group]:not([hidden])');
    const shown = clubs.filter((club) => !club.hidden);
    empty.hidden = shown.length > 0;
    count.textContent = clubsCount(shown.length, list.querySelectorAll('[data-pool]:not([hidden])').length, pool, order);
    document.dispatchEvent(new Event('volley37:clubs-shown'));
  };

  // By name, the clubs leave their towns for a single list; by town, they go back in their first order.
  const places = new Map(clubs.map((club) => [club, club.parentElement!]));
  const sortBy = (chosen: string): void => {
    order = chosen === 'name' ? 'name' : 'town';
    for (const button of sortButtons) button.setAttribute('aria-pressed', String(button.dataset.clubSort === order));
    sortLabel.textContent = order === 'name' ? 'Par nom' : 'Par commune';
    sortMenu.open = false;
    const byName = order === 'name';
    list.classList.toggle('is-by-name', byName);
    flat.hidden = !byName;
    if (byName) {
      for (const club of [...clubs].sort((a, b) => (a.dataset.name ?? '').localeCompare(b.dataset.name ?? '', 'fr'))) flat.append(club);
    } else {
      for (const club of clubs) places.get(club)!.append(club);
      // The followed club goes first again in its town.
      document.dispatchEvent(new Event('volley37:content'));
    }
    apply();
  };

  search.addEventListener('input', apply);
  for (const button of sortButtons) button.addEventListener('click', () => sortBy(button.dataset.clubSort ?? 'town'));
  tools.hidden = false;
  poolFilter((chosen) => {
    pool = chosen;
    apply();
  });
}
