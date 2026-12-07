import { describe, expect, it } from 'vitest';
import { computeStandings } from '../core/standings.ts';
import { SIMULATED_SCORES, groupStakes, matchStakes, openMatches, scoresLabel, simulate, simulatorData } from '../site/lib/simulator.ts';
import { CURRENT_POOL_FIXTURES, parseFixture } from './helpers.ts';

const pool = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data).find((p) => p.pool === 'E')!;
const row = (rows: ReturnType<typeof computeStandings>, team: string) => rows.find((r) => r.team === team)!;

describe('standings simulator', () => {
  it('without a pick, gives the real standings', () => {
    expect(simulate(pool, {})).toEqual(computeStandings(pool));
  });

  it('counts a picked result with the championship points', () => {
    const match = openMatches(pool)[0]!;
    const before = computeStandings(pool);
    const after = simulate(pool, { [match.id]: [3, 2] });
    expect(row(after, match.home).points).toBe(row(before, match.home).points + 6);
    expect(row(after, match.away).points).toBe(row(before, match.away).points + 3);
    expect(row(after, match.home).played).toBe(row(before, match.home).played + 1);
    expect(row(after, match.away).setsWon).toBe(row(before, match.away).setsWon + 2);
    expect(row(after, match.home).pointsWon).toBe(row(before, match.home).pointsWon);
  });

  it('ignores a pick on a match that already has a result', () => {
    const played = pool.matches.find((m) => m.status === 'validated')!;
    expect(simulate(pool, { [played.id]: [0, 3] })).toEqual(computeStandings(pool));
  });

  it('sends the browser only what the standings need', () => {
    const data = simulatorData(pool);
    expect(computeStandings(data)).toEqual(computeStandings(pool));
    expect(data.matches.every((m) => m.venue === '' && m.postponed === null)).toBe(true);
  });

  it('gives the rank and points of both teams for every result of a match to play', () => {
    const match = openMatches(pool).find((m) => m.status === 'scheduled')!;
    const stakes = matchStakes(pool, match)!;
    expect(stakes.map((s) => s.score)).toEqual(SIMULATED_SCORES);
    for (const stake of stakes) {
      const rows = simulate(pool, { [match.id]: stake.score });
      expect(stake.home).toEqual({ rank: row(rows, match.home).rank, points: row(rows, match.home).points });
      expect(stake.away).toEqual({ rank: row(rows, match.away).rank, points: row(rows, match.away).points });
    }
    expect(stakes[0]!.home.points).toBe(row(computeStandings(pool), match.home).points + 6);
    expect(stakes[0]!.away.points).toBe(row(computeStandings(pool), match.away).points + 1);
  });

  it('has no stakes for a played match, nor before the first result of the pool', () => {
    expect(matchStakes(pool, pool.matches.find((m) => m.status === 'validated')!)).toBeNull();
    const fresh = { ...pool, matches: pool.matches.map((m) => ({ ...m, status: 'scheduled' as const, sets: [], score: null })) };
    expect(matchStakes(fresh, fresh.matches[0]!)).toBeNull();
  });
});

describe('stakes by winner', () => {
  const stake = (score: [number, number], home: number, away: number) => ({
    score,
    home: { rank: home, points: 0 },
    away: { rank: away, points: 0 },
  });

  it('merges the scores in a row that give both teams the same ranks, from the biggest win', () => {
    const groups = groupStakes([
      stake([3, 0], 1, 5),
      stake([3, 1], 1, 5),
      stake([3, 2], 2, 5),
      stake([2, 3], 3, 4),
      stake([1, 3], 3, 3),
      stake([0, 3], 3, 3),
    ]);
    expect(groups).toEqual([
      {
        winner: 'home',
        outcomes: [
          { scores: [[3, 0], [3, 1]], home: 1, away: 5 },
          { scores: [[3, 2]], home: 2, away: 5 },
        ],
      },
      {
        winner: 'away',
        outcomes: [
          { scores: [[0, 3], [1, 3]], home: 3, away: 3 },
          { scores: [[2, 3]], home: 3, away: 4 },
        ],
      },
    ]);
  });

  it('keeps every score of a real match', () => {
    const match = openMatches(pool).find((m) => m.status === 'scheduled')!;
    const scores = groupStakes(matchStakes(pool, match)!).flatMap((g) => g.outcomes.flatMap((o) => o.scores));
    expect(scores).toHaveLength(SIMULATED_SCORES.length);
    expect(new Set(scores.map(String))).toEqual(new Set(SIMULATED_SCORES.map(String)));
  });

  it('names merged scores', () => {
    expect(scoresLabel([[3, 1]])).toBe('3-1');
    expect(scoresLabel([[3, 0], [3, 1]])).toBe('3-0 ou 3-1');
    expect(scoresLabel([[0, 3], [1, 3], [2, 3]])).toBe('0-3 à 2-3');
  });
});
