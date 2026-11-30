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

  // Open question in ROADMAP.md: for two 2009 forfeits the site counts the sets of the
  // "sets won" column, which contradicts the set details we store.
  it('archive-2009-poule-a.html: only the sets of the teams involved in contradictory forfeits differ', () => {
    const { data, siteStandings } = parseFixture('archive-2009-poule-a.html');
    const { differences } = compareWithSite(computeStandings(data), siteStandings);
    expect(differences.every((d) => /^(USEAB 1|Esvres VB 1|Bléré VB 1) : sets(Won|Lost) =/.test(d))).toBe(true);
    expect(differences).toHaveLength(6);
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
    status: 'validated', sets: [], postponed: null, forfeit: null, ...m,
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

  it('gives 0 point to a forfeiting team and the win to its opponent, whatever the sets say', () => {
    const rows = computeStandings(pool([{ forfeit: 'home', sets: [[25, 20], [25, 20], [20, 25], [25, 20]] }]));
    expect(rows.find((r) => r.team === 'a')).toMatchObject({ points: 0, won: 0, lost: 1 });
    expect(rows.find((r) => r.team === 'b')).toMatchObject({ points: 6, won: 1, lost: 0 });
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
