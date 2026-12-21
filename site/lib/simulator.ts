import type { Match, PoolData } from '../../core/model.ts';
import { computeStandings, type StandingRow } from '../../core/standings.ts';
import { hasResult } from './match-status.ts';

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

export interface StakeSide {
  /** Points won in this match. */
  gained: number;
  /** Points after the match. */
  points: number;
  /** Rank just after the match, the other matches left to play. */
  rank: number;
}

export interface Stake {
  /** Sets won by the home team, then by the away team. */
  score: [number, number];
  home: StakeSide;
  away: StakeSide;
}

/**
 * Points and rank of the two teams after a match still to play, for each result it can have, the other matches left
 * to play (owner's choice, 21/12/2026: points and gap, with the rank that gives them meaning). `null` once the match
 * has a result, and before the pool's first result, when every rank is a tie.
 */
export function matchStakes(pool: PoolData, match: Match): Stake[] | null {
  if (hasResult(match) || !pool.matches.some(hasResult)) return null;
  const now = computeStandings(pool);
  const pointsNow = (team: string) => now.find((r) => r.team === team)!.points;
  return SIMULATED_SCORES.map((score) => {
    const rows = simulate(pool, { [match.id]: score });
    const side = (team: string): StakeSide => {
      const { points, rank } = rows.find((r) => r.team === team)!;
      return { gained: points - pointsNow(team), points, rank };
    };
    return { score, home: side(match.home), away: side(match.away) };
  });
}

export interface StakeGroup {
  winner: 'home' | 'away';
  /** From the winner's 3-0 to its 3-2. */
  stakes: Stake[];
}

/** The stakes of a match by winner, home team first. */
export function groupStakes(stakes: Stake[]): StakeGroup[] {
  const group = (winner: 'home' | 'away'): StakeGroup => ({
    winner,
    stakes: stakes
      .filter(({ score }) => (winner === 'home' ? score[0] > score[1] : score[1] > score[0]))
      .sort((a, b) => (winner === 'home' ? a.score[1] - b.score[1] : a.score[0] - b.score[0])),
  });
  return [group('home'), group('away')];
}

/** What a team's points say against the other's: "3 pts d'avance", "à égalité" or nothing for the team behind. */
export function leadLabel(points: number, otherPoints: number): string | null {
  if (points === otherPoints) return 'à égalité';
  if (points < otherPoints) return null;
  const lead = points - otherPoints;
  return `${lead} pt${lead > 1 ? 's' : ''} d’avance`;
}
