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

export interface Stake {
  /** Sets won by the home team, then by the away team. */
  score: [number, number];
  home: { rank: number; points: number };
  away: { rank: number; points: number };
}

/**
 * Rank and points of the two teams after a match still to play, for each result it can have, the other matches
 * left as they are. `null` once the match has a result, and before the pool's first result, when every rank is a tie.
 */
export function matchStakes(pool: PoolData, match: Match): Stake[] | null {
  if (hasResult(match) || !pool.matches.some(hasResult)) return null;
  return SIMULATED_SCORES.map((score) => {
    const rows = simulate(pool, { [match.id]: score });
    const side = (team: string) => {
      const row = rows.find((r) => r.team === team)!;
      return { rank: row.rank, points: row.points };
    };
    return { score, home: side(match.home), away: side(match.away) };
  });
}

export interface StakeOutcome {
  /** The scores that lead to these ranks, from the winner's biggest win to its narrowest. */
  scores: [number, number][];
  /** Ranks of the two teams just after the match. */
  home: number;
  away: number;
}

export interface StakeGroup {
  winner: 'home' | 'away';
  outcomes: StakeOutcome[];
}

/**
 * The stakes of a match by winner, home team first: within each, scores in a row that give both teams the same ranks
 * are merged. Each group goes from the winner's 3-0 to its 3-2.
 */
export function groupStakes(stakes: Stake[]): StakeGroup[] {
  const group = (winner: 'home' | 'away'): StakeGroup => {
    const won = stakes
      .filter(({ score }) => (winner === 'home' ? score[0] > score[1] : score[1] > score[0]))
      .sort((a, b) => (winner === 'home' ? a.score[1] - b.score[1] : a.score[0] - b.score[0]));
    const outcomes: StakeOutcome[] = [];
    for (const { score, home, away } of won) {
      const last = outcomes.at(-1);
      if (last && last.home === home.rank && last.away === away.rank) last.scores.push(score);
      else outcomes.push({ scores: [score], home: home.rank, away: away.rank });
    }
    return { winner, outcomes };
  };
  return [group('home'), group('away')];
}

/** "3-1", "3-0 ou 3-1", "3-0 à 3-2": the scores of a merged outcome, which follow each other. */
export function scoresLabel(scores: [number, number][]): string {
  const text = ([a, b]: [number, number]) => `${a}-${b}`;
  if (scores.length === 1) return text(scores[0]!);
  if (scores.length === 2) return `${text(scores[0]!)} ou ${text(scores[1]!)}`;
  return `${text(scores[0]!)} à ${text(scores.at(-1)!)}`;
}
