import { describe, expect, it } from 'vitest';
import type { PoolData } from '../core/model.ts';
import { computeStandings } from '../core/standings.ts';
import { compareWithSite } from '../scraper/compare.ts';
import { CURRENT_POOL_FIXTURES, parseFixture } from './helpers.ts';

describe('recomputed standings against the standings shown by the source site', () => {
  it.each([...CURRENT_POOL_FIXTURES, 'archive-2025-poule-e.html'])('%s: identical', (name) => {
    const { data, siteStandings } = parseFixture(name);
    expect(compareWithSite(computeStandings(data), siteStandings)).toEqual({ differences: [], warnings: [] });
  });

  it('poule-f-2026-11-30.html: identical, except the order of a tie at the average, reported as a warning', () => {
    const { data, siteStandings } = parseFixture('poule-f-2026-11-30.html');
    const { differences, warnings } = compareWithSite(computeStandings(data), siteStandings);
    expect(differences).toEqual([]);
    expect(warnings).toEqual([expect.stringMatching(/US Chambray 2.*PL Paul Bert 4|PL Paul Bert 4.*US Chambray 2/)]);
  });

  it('still stops on a real difference of the average ranking', () => {
    const { data, siteStandings } = parseFixture('poule-e.html');
    const swapped = siteStandings.map((row) =>
      row.name === 'Ste Maure VB 1' ? { ...row, ratioRank: 12 } : row.name === 'USEAB 4' ? { ...row, ratioRank: 1 } : row,
    );
    expect(compareWithSite(computeStandings(data), swapped).differences).toHaveLength(2);
  });

  it('still stops on a real difference of the points ranking', () => {
    const { data, siteStandings } = parseFixture('poule-e.html');
    const first = siteStandings.find((row) => row.rank === 1)!.name;
    const last = siteStandings.find((row) => row.rank === siteStandings.length)!.name;
    const swapped = siteStandings.map((row) =>
      row.name === first ? { ...row, rank: siteStandings.length } : row.name === last ? { ...row, rank: 1 } : row,
    );
    expect(compareWithSite(computeStandings(data), swapped).differences).toHaveLength(2);
  });

  it('before the first result, another order of the fully tied teams is a warning', () => {
    const { data } = parseFixture('poule-e.html');
    const notStarted = { ...data, matches: data.matches.map((m) => ({ ...m, status: 'scheduled' as const, sets: [], score: null, forfeit: null })) };
    const ours = computeStandings(notStarted);
    const reversed = ours.map((row) => ({ ...row, rank: ours.length + 1 - row.rank, ratioRank: ours.length + 1 - row.ratioRank }));
    const { differences, warnings } = compareWithSite(ours, reversed);
    expect(differences).toEqual([]);
    expect(warnings).toEqual([expect.stringMatching(/^égalité parfaite aux points entre /), expect.stringMatching(/^égalité à la moyenne entre /)]);
  });

  // Two 2009 forfeits were declared after the match: the published score (0-3) contradicts the set details.
  it('archive-2009-poule-a.html: identical, the published score of forfeits prevailing over the set details', () => {
    const { data, siteStandings } = parseFixture('archive-2009-poule-a.html');
    expect(compareWithSite(computeStandings(data), siteStandings)).toEqual({ differences: [], warnings: [] });
  });
});

const pool = (matches: Partial<PoolData['matches'][number]>[]): PoolData => ({
  season: 2026,
  pool: 'X',
  fetchedAt: '2026-11-26T17:47:00+01:00',
  teams: [
    { id: 'a', name: 'A 1', club: 'A' },
    { id: 'b', name: 'B 1', club: 'B' },
  ],
  matches: matches.map((m, i) => ({
    id: `m${i}`, leg: 'A', round: 1, date: '2026-11-02T20:30:00+01:00', home: 'a', away: 'b', venue: '', venueId: null,
    status: 'validated', sets: [], score: null, postponed: null, forfeit: null, ...m,
  })),
});

describe('scoring rules', () => {
  it('gives 6 points for a win and 1 point plus 1 per set won for a loss', () => {
    const rows = computeStandings(pool([{ sets: [[25, 20], [20, 25], [25, 20], [18, 25], [15, 10]] }]));
    expect(rows.map((r) => [r.team, r.points, r.won, r.setsWon, r.setsLost])).toEqual([
      ['a', 6, 1, 3, 2],
      ['b', 3, 0, 2, 3],
    ]);
  });

  it('counts matches entered but not yet validated, and ignores the others', () => {
    const rows = computeStandings(pool([
      { status: 'played', sets: [[25, 20], [25, 20], [25, 20]] },
      { status: 'scheduled' },
      { status: 'postponed', postponed: { rescheduled: false, requestedBy: 'a' } },
    ]));
    expect(rows.find((r) => r.team === 'a')).toMatchObject({ played: 1, points: 6 });
    expect(rows.find((r) => r.team === 'b')).toMatchObject({ played: 1, points: 1 });
  });

  it('gives 0 point and a loss to a team declared forfeit, and its opponent the result of the published score', () => {
    // 2009: forfeit after a match won on court, published score rewritten to 0-3.
    const rewritten = computeStandings(pool([{ forfeit: 'home', sets: [[25, 20], [25, 20], [20, 25], [25, 20]], score: [0, 3] }]));
    expect(rewritten.find((r) => r.team === 'a')).toMatchObject({ points: 0, won: 0, lost: 1, setsWon: 0 });
    expect(rewritten.find((r) => r.team === 'b')).toMatchObject({ points: 6, won: 1, lost: 0, setsWon: 3 });

    // 2014: players without a licence, the winner on court is declared forfeit and the score kept (3-2).
    const kept = computeStandings(pool([{ forfeit: 'home', sets: [[25, 20], [20, 25], [25, 20], [20, 25], [15, 10]], score: [3, 2] }]));
    expect(kept.find((r) => r.team === 'a')).toMatchObject({ points: 0, won: 0, lost: 1 });
    expect(kept.find((r) => r.team === 'b')).toMatchObject({ points: 3, won: 0, lost: 1, setsWon: 2 });
  });

  it('gives 0 point and a loss to both teams after a double forfeit', () => {
    const rows = computeStandings(pool([{ forfeit: 'both', sets: [], score: [0, 0] }]));
    expect(rows.map((r) => [r.team, r.points, r.played, r.lost])).toEqual([
      ['a', 0, 1, 1],
      ['b', 0, 1, 1],
    ]);
  });

  it('sorts by points, then set difference, then point difference', () => {
    const rows = computeStandings({
      ...pool([]),
      teams: [
        { id: 'a', name: 'A 1', club: 'A' },
        { id: 'b', name: 'B 1', club: 'B' },
        { id: 'c', name: 'C 1', club: 'C' },
      ],
      matches: pool([
        { home: 'a', away: 'c', sets: [[25, 23], [25, 23], [25, 23]] },
        { home: 'b', away: 'c', sets: [[25, 10], [25, 10], [25, 10]] },
      ]).matches,
    });
    expect(rows.map((r) => r.team)).toEqual(['b', 'a', 'c']);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3]);
  });
});
