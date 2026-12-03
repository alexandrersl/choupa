import { describe, expect, it } from 'vitest';
import { computeStandings } from '../core/standings.ts';
import { openMatches, simulate, simulatorData } from '../site/lib/simulator.ts';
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
});
