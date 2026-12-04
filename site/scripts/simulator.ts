import type { PoolData } from '../../core/model.ts';
import { simulate, type Picks } from '../lib/simulator.ts';
import { ordinal } from '../lib/words.ts';

/**
 * Standings simulator of a pool page: the visitor picks results of the matches still to play and the table is
 * recomputed in the page. Picks are kept for the visit (sessionStorage), per pool.
 */
const root = document.querySelector<HTMLElement>('[data-simulator]');
const data = document.querySelector<HTMLScriptElement>('[data-sim-pool]');

if (root && data) {
  const pool = JSON.parse(data.textContent!) as PoolData;
  const key = `volley37-simulator-${pool.season}-${pool.pool}`;
  const body = root.querySelector<HTMLElement>('[data-sim-rows]')!;
  const rows = new Map([...body.querySelectorAll<HTMLTableRowElement>('tr[data-team]')].map((tr) => [tr.dataset.team!, tr]));
  const up = Number(body.dataset.up);
  const down = Number(body.dataset.down);
  const count = root.querySelector<HTMLElement>('[data-sim-count]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-sim-reset]')!;
  const mine = (() => {
    try {
      return localStorage.getItem('volley37-team');
    } catch {
      return null;
    }
  })();
  const mineRank = root.querySelector<HTMLElement>('[data-sim-mine-rank]')!;

  const read = (): Picks => {
    const picks: Picks = {};
    for (const input of root.querySelectorAll<HTMLInputElement>('.sim-match input:checked')) {
      if (!input.value) continue;
      const [home, away] = input.value.split('-').map(Number);
      picks[input.name] = [home!, away!];
    }
    return picks;
  };

  const render = (): void => {
    const picks = read();
    const picked = Object.keys(picks).length;
    const standings = simulate(pool, picks);
    standings.forEach((row, index) => {
      const tr = rows.get(row.team)!;
      const moved = Number(tr.dataset.rank) - row.rank;
      tr.querySelector('[data-sim="rank"]')!.textContent = String(row.rank);
      tr.querySelector('[data-sim="played"]')!.textContent = String(row.played);
      tr.querySelector('[data-sim="won"]')!.textContent = String(row.won);
      tr.querySelector('[data-sim="points"]')!.textContent = String(row.points);
      const move = tr.querySelector<HTMLElement>('[data-sim="move"]')!;
      move.textContent = moved > 0 ? `▲${moved}` : moved < 0 ? `▼${-moved}` : '';
      move.title = moved > 0 ? `Gagne ${moved} place${moved > 1 ? 's' : ''}` : moved < 0 ? `Perd ${-moved} place${moved < -1 ? 's' : ''}` : '';
      tr.classList.toggle('zone-up', index < up);
      tr.classList.toggle('zone-down', index >= standings.length - down);
      body.append(tr);
    });
    count.textContent =
      picked === 0
        ? 'Aucun résultat choisi : le classement réel.'
        : `${picked} résultat${picked > 1 ? 's' : ''} choisi${picked > 1 ? 's' : ''}.`;
    reset.disabled = picked === 0;
    const me = standings.find((row) => row.team === mine);
    if (me) {
      const moved = Number(rows.get(me.team)!.dataset.rank) - me.rank;
      mineRank.textContent = `${me.name} : ${ordinal(me.rank)}, ${me.points} pts${moved > 0 ? ` (▲${moved})` : moved < 0 ? ` (▼${-moved})` : ''}`;
      mineRank.hidden = false;
    }
    try {
      sessionStorage.setItem(key, JSON.stringify(picks));
    } catch {
      // Private browsing: picks are only lost on reload.
    }
  };

  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? '{}') as Picks;
    for (const [match, [home, away]] of Object.entries(saved)) {
      const input = root.querySelector<HTMLInputElement>(`input[name="${CSS.escape(match)}"][value="${home}-${away}"]`);
      if (input) input.checked = true;
    }
  } catch {
    // Nothing saved.
  }

  root.addEventListener('change', render);
  reset.addEventListener('click', () => {
    for (const input of root.querySelectorAll<HTMLInputElement>('.sim-match input[value=""]')) input.checked = true;
    render();
  });

  const toggle = root.querySelector<HTMLElement>('[data-sim-mine-toggle]')!;
  const onlyMine = root.querySelector<HTMLInputElement>('[data-sim-mine]')!;
  if (mine && rows.has(mine)) {
    toggle.hidden = false;
    for (const match of root.querySelectorAll<HTMLElement>('[data-sim-match]')) {
      match.classList.toggle('is-mine', match.dataset.home === mine || match.dataset.away === mine);
    }
    onlyMine.addEventListener('change', () => {
      for (const match of root.querySelectorAll<HTMLElement>('[data-sim-match]')) {
        match.hidden = onlyMine.checked && match.dataset.home !== mine && match.dataset.away !== mine;
      }
      for (const round of root.querySelectorAll<HTMLDetailsElement>('.sim-round')) {
        const visible = round.querySelector('[data-sim-match]:not([hidden])') !== null;
        round.hidden = !visible;
        if (onlyMine.checked && visible) round.open = true;
      }
    });
  }

  const mineRow = mine ? rows.get(mine) : undefined;
  if (mineRow) {
    // The bottom margin leaves out the part of the screen under the navigation bar and the label itself.
    new IntersectionObserver(([entry]) => mineRank.classList.toggle('is-off', entry!.isIntersecting), {
      rootMargin: '0px 0px -140px 0px',
    }).observe(mineRow);
  }

  document.querySelector<HTMLElement>('[data-sim-nojs]')!.hidden = true;
  root.hidden = false;
  render();
}
