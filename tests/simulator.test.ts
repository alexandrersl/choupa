import { describe, expect, it } from 'vitest';
import { computeStandings } from '../core/standings.ts';
import { SIMULATED_SCORES, groupStakes, leadLabel, matchStakes, openMatches, simulate, simulatorData } from '../site/lib/simulator.ts';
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

  it('gives the points of both teams, and what they won, for every result of a match to play', () => {
    const match = openMatches(pool).find((m) => m.status === 'scheduled')!;
    const stakes = matchStakes(pool, match)!;
    const now = computeStandings(pool);
    expect(stakes.map((s) => s.score)).toEqual(SIMULATED_SCORES);
    for (const stake of stakes) {
      const rows = simulate(pool, { [match.id]: stake.score });
      expect(stake.home.points).toBe(row(rows, match.home).points);
      expect(stake.away.points).toBe(row(rows, match.away).points);
    }
    // Scale of article 13: 6 points for a win, 1 plus 1 per set won for a loss.
    expect(stakes.map((s) => [s.home.gained, s.away.gained])).toEqual([[6, 1], [6, 2], [6, 3], [3, 6], [2, 6], [1, 6]]);
    expect(stakes[0]!.home.points).toBe(row(now, match.home).points + 6);
  });

  it('gives the rank of both teams just after the match, as the simulator would', () => {
    const match = openMatches(pool).find((m) => m.status === 'scheduled')!;
    for (const stake of matchStakes(pool, match)!) {
      const rows = simulate(pool, { [match.id]: stake.score });
      expect(stake.home.rank).toBe(row(rows, match.home).rank);
      expect(stake.away.rank).toBe(row(rows, match.away).rank);
    }
  });

  it('has no stakes for a played match, nor before the first result of the pool', () => {
    expect(matchStakes(pool, pool.matches.find((m) => m.status === 'validated')!)).toBeNull();
    const fresh = { ...pool, matches: pool.matches.map((m) => ({ ...m, status: 'scheduled' as const, sets: [], score: null })) };
    expect(matchStakes(fresh, fresh.matches[0]!)).toBeNull();
  });
});

describe('stakes by winner', () => {
  it('groups the results by winner, each from its 3-0 to its 3-2', () => {
    const match = openMatches(pool).find((m) => m.status === 'scheduled')!;
    const groups = groupStakes(matchStakes(pool, match)!);
    expect(groups.map((g) => [g.winner, g.stakes.map((s) => s.score.join('-'))])).toEqual([
      ['home', ['3-0', '3-1', '3-2']],
      ['away', ['0-3', '1-3', '2-3']],
    ]);
  });

  it('says the lead of the team ahead, or a tie', () => {
    expect(leadLabel(20, 15)).toBe('5 pts d’avance');
    expect(leadLabel(16, 15)).toBe('1 pt d’avance');
    expect(leadLabel(15, 15)).toBe('à égalité');
    expect(leadLabel(15, 20)).toBeNull();
  });
});
