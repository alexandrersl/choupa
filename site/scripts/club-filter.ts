/// <reference lib="dom" />
/** Clubs page: the pool menu (pool-filter.ts) shows the teams of a single pool, with their clubs and towns. */
import { clubsCount } from '../lib/views.ts';
import { poolFilter } from './pool-filter.ts';

const list = document.querySelector<HTMLElement>('[data-club-list]');

if (list) {
  const count = document.querySelector<HTMLElement>('[data-clubs-count]')!;
  poolFilter((pool) => {
    if (pool) list.dataset.filter = pool;
    else delete list.dataset.filter;
    for (const team of list.querySelectorAll<HTMLElement>('[data-pool]')) team.hidden = pool !== '' && team.dataset.pool !== pool;
    for (const club of list.querySelectorAll<HTMLElement>('[data-club-group]')) club.hidden = !club.querySelector('[data-pool]:not([hidden])');
    for (const town of list.querySelectorAll<HTMLElement>('[data-town-group]')) town.hidden = !town.querySelector('[data-club-group]:not([hidden])');
    const clubs = list.querySelectorAll('[data-club-group]:not([hidden])').length;
    count.textContent = clubsCount(clubs, list.querySelectorAll('[data-pool]:not([hidden])').length, pool);
  });
}
