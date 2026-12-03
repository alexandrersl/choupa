import type { Match, PoolData } from '../../core/model.ts';
import { computeStandings, type StandingRow } from '../../core/standings.ts';

/** Results a visitor can pick for a match, in sets, home team first. */
export const SIMULATED_SCORES: readonly [number, number][] = [
  [3, 0],
  [3, 1],
  [3, 2],
  [2, 3],
  [1, 3],
  [0, 3],
];

/** Picked results, by match id: sets won by the home team, then by the away team. */
export type Picks = Record<string, [number, number]>;

const hasResult = (m: Match): boolean => m.status === 'validated' || m.status === 'played';

/** Matches still without a result: the ones a visitor can simulate. */
export const openMatches = (pool: PoolData): Match[] => pool.matches.filter((m) => !hasResult(m));

/**
 * Standings once the picked results are added, with the championship's own computation. A picked match counts as
 * played with that score and no set detail, so the point difference, the last tie-breaker, only reflects real matches.
 * Picks on matches that already have a result are ignored.
 */
export function simulate(pool: PoolData, picks: Picks): StandingRow[] {
  return computeStandings({
    ...pool,
    matches: pool.matches.map((m) => {
      const pick = picks[m.id];
      return pick && !hasResult(m) ? { ...m, status: 'played', score: pick, sets: [], forfeit: null } : m;
    }),
  });
}

/** The part of a pool the simulator needs in the browser. */
export function simulatorData(pool: PoolData): PoolData {
  return {
    ...pool,
    matches: pool.matches.map((m) => ({ ...m, venue: '', venueId: null, postponed: null })),
  };
}
