import { describe, expect, it } from 'vitest';
import type { Match, PoolData } from '../core/model.ts';
import { computeStandings } from '../core/standings.ts';
import { clubJourney, clubTitles, honours, journeyChart, journeyTable } from '../site/lib/honours.ts';
import { leaderBoards, seasonFacts, teamStats } from '../site/lib/stats.ts';
import { buildSeason } from '../site/lib/views.ts';
import { CURRENT_POOL_FIXTURES, parseFixture } from './helpers.ts';

const pools = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data);
const poolE = buildSeason(pools).pools.find((p) => p.pool === 'E')!;

let day = 0;
function match(home: string, away: string, sets: [number, number][], extra: Partial<Match> = {}): Match {
  day += 1;
  const date = `2026-10-${String(day).padStart(2, '0')}T20:30:00+02:00`;
  return {
    id: `${home}-${away}-${day}`, leg: 'A', round: day, date, home, away, venue: 'Gymnase', venueId: null,
    status: 'validated', sets, score: null, postponed: null, forfeit: null, ...extra,
  };
}

function pool(matches: Match[], season = 2026, letter = 'A'): PoolData {
  return {
    season, pool: letter, fetchedAt: '2026-11-26T15:40:00+01:00',
    teams: ['Alpha 1', 'Beta 1', 'Gamma 1'].map((name) => ({ id: name.toLowerCase().replace(' ', '-'), name, club: name.split(' ')[0]! })),
    matches,
  };
}

const win30: [number, number][] = [[25, 20], [25, 20], [25, 20]];
/** Home side loses 2-3. */
const loss32: [number, number][] = [[25, 20], [20, 25], [25, 20], [20, 25], [10, 15]];

describe('team statistics', () => {
  const data = pool([
    match('alpha-1', 'beta-1', win30),
    match('gamma-1', 'alpha-1', loss32),
    match('alpha-1', 'gamma-1', [[0, 25], [0, 25], [0, 25]], { forfeit: 'home', score: [0, 3] }),
    match('beta-1', 'gamma-1', win30, { status: 'scheduled', sets: [] }),
  ]);
  const [alpha, beta, gamma] = teamStats(data);

  it('splits home and away records, forfeits counting as losses like in the standings', () => {
    expect(alpha!.home).toEqual({ won: 1, played: 2 });
    expect(alpha!.away).toEqual({ won: 1, played: 1 });
    expect(gamma!.home).toEqual({ won: 0, played: 1 });
    expect(beta!.home.played + beta!.away.played).toBe(1);
  });

  it('counts sets and points of matches played out, never of a forfeit', () => {
    expect(alpha!.sets).toBe(8);
    expect(alpha!.pointsFor).toBe(75 + 20 + 25 + 20 + 25 + 15);
    expect(alpha!.pointsAgainst).toBe(60 + 25 + 20 + 25 + 20 + 10);
    expect(gamma!.sets).toBe(5);
  });

  it('records five-set matches, 3-0 wins and runs of wins', () => {
    expect(alpha!.fiveSets).toEqual({ won: 1, played: 1 });
    expect(gamma!.fiveSets).toEqual({ won: 0, played: 1 });
    expect(alpha!.sweeps).toBe(1);
    expect(alpha!.longestWinRun).toBe(2);
    expect(alpha!.currentRun).toEqual({ outcome: 'D', length: 1 });
    expect(gamma!.currentRun).toEqual({ outcome: 'V', length: 1 });
  });

  it('agrees with the standings on every pool of the fixtures', () => {
    for (const p of pools) {
      const rows = new Map(computeStandings(p).map((r) => [r.team, r]));
      for (const s of teamStats(p)) {
        const row = rows.get(s.team.id)!;
        expect(s.home.won + s.away.won).toBe(row.won);
        expect(s.home.played + s.away.played).toBe(row.played);
        if (!p.matches.some((m) => m.forfeit)) {
          expect(s.pointsFor).toBe(row.pointsWon);
          expect(s.sets).toBe(row.setsWon + row.setsLost);
        }
      }
    }
  });
});

describe('leader boards', () => {
  const boards = leaderBoards(teamStats(poolE), 3);
  const byId = new Map(boards.map((b) => [b.id, b]));

  it('ranks attack from most and defence from fewest points per set', () => {
    const perSet = (s: { pointsFor: number; sets: number }): number => s.pointsFor / s.sets;
    const attack = byId.get('attaque')!.leaders;
    expect(attack.length).toBeLessThanOrEqual(3);
    expect(perSet(attack[0]!.stats)).toBeGreaterThanOrEqual(perSet(attack[1]!.stats));
    const defence = byId.get('defense')!.leaders.map((l) => l.stats.pointsAgainst / l.stats.sets);
    expect(defence).toEqual([...defence].sort((a, b) => a - b));
  });

  it('gives teams level on the figure the same rank', () => {
    for (const b of boards) {
      b.leaders.forEach((l, i) => {
        if (i > 0 && l.value === b.leaders[i - 1]!.value && b.id !== 'domicile' && b.id !== 'exterieur' && b.id !== 'cinq-sets') {
          expect(l.rank).toBe(b.leaders[i - 1]!.rank);
        }
        expect(l.rank).toBeLessThanOrEqual(i + 1);
      });
    }
  });

  it('leaves out teams with too few matches for a share to mean something', () => {
    const data = pool([match('alpha-1', 'beta-1', win30), match('gamma-1', 'beta-1', win30), match('gamma-1', 'alpha-1', win30), match('gamma-1', 'beta-1', win30)]);
    const home = leaderBoards(teamStats(data)).find((b) => b.id === 'domicile')!;
    expect(home.leaders.map((l) => l.stats.team.id)).toEqual(['gamma-1']);
  });

  it('marks a run of wins still going on', () => {
    const data = pool([match('alpha-1', 'beta-1', win30), match('gamma-1', 'alpha-1', loss32), match('alpha-1', 'beta-1', win30)]);
    const runs = leaderBoards(teamStats(data)).find((b) => b.id === 'series')!;
    expect(runs.leaders[0]).toMatchObject({ value: '3', ongoing: true });
  });
});

describe('season figures', () => {
  it('measures shares of the matches played out and finds the longest sets', () => {
    const data = pool([
      match('alpha-1', 'beta-1', win30),
      match('gamma-1', 'alpha-1', [[33, 31], ...loss32.slice(1)]),
      match('alpha-1', 'gamma-1', [[0, 25], [0, 25], [0, 25]], { forfeit: 'home', score: [0, 3] }),
    ]);
    const { all, longest } = seasonFacts([data]);
    expect(all).toMatchObject({ matches: 3, forfeits: 1, threeNil: 0.5, fiveSets: 0.5, homeWins: 1 / 3 });
    expect(longest[0]).toMatchObject({ set: 1, score: [33, 31] });
  });
});

describe('honours', () => {
  const finished = (season: number, winner: string) =>
    buildSeason([
      pool([match(winner, 'beta-1', win30), match('gamma-1', winner, [[20, 25], [20, 25], [20, 25]]), match('beta-1', 'gamma-1', win30)], season, 'A'),
    ]);
  const running = buildSeason([pool([match('beta-1', 'alpha-1', win30), match('gamma-1', 'alpha-1', win30, { status: 'scheduled', sets: [] })], 2026, 'A')]);
  const seasons = [finished(2024, 'alpha-1'), finished(2025, 'alpha-1'), running];
  const list = honours(seasons);

  it('names the first of each pool, most recent season first, and tells a season in progress', () => {
    expect(list.map((s) => [s.season, s.finished])).toEqual([[2026, false], [2025, true], [2024, true]]);
    expect(list[1]!.champions.map((c) => c.team.name)).toEqual(['Alpha 1']);
    expect(list[0]!.champions.map((c) => c.team.name)).toEqual(['Beta 1']);
  });

  it('counts titles of finished seasons only', () => {
    expect(clubTitles(list).map((c) => [c.name, c.titles.length])).toEqual([['Alpha', 2]]);
  });

  it('follows a club through the seasons', () => {
    expect(clubJourney(seasons, 'beta').map((s) => [s.season, s.teams.map((t) => t.rank)])).toEqual([[2026, [1]], [2025, [2]], [2024, [2]]]);
  });
});

describe('club journey table', () => {
  it('puts each team number in its column and marks pool changes', () => {
    const season = (year: number, letters: Record<string, string>) =>
      buildSeason(
        Object.entries(letters).map(([letter, team]) => ({
          season: year, pool: letter, fetchedAt: '2026-11-26T15:40:00+01:00',
          teams: [team, 'Other 1', 'Other 2'].map((name, i) => ({ id: `${name.toLowerCase().replace(' ', '-')}-${letter}${i}`, name, club: name.split(' ')[0]! })),
          matches: [],
        })),
      );
    const seasons = [season(2024, { A: 'Club 2', B: 'Club 1' }), season(2025, { A: 'Club 1', C: 'Club 2' })];
    const table = journeyTable(clubJourney(seasons, 'club'));
    expect(table.columns).toEqual(['1', '2']);
    expect(table.rows.map((r) => r.cells.map((c) => [c?.place.pool, c?.move]))).toEqual([
      [['A', 'up'], ['C', 'down']],
      [['B', null], ['A', null]],
    ]);
    expect(table.seasonsInA).toBe(2);
  });
});

describe('club journey chart', () => {
  it('places each team by pool and rank, and cuts its line on a missing season', () => {
    const place = (season: number, pool: string, rank: number) => ({
      season, pool, rank, teamsInPool: 10, points: 0, won: 0, played: 1, team: { id: 'club-1', name: 'Club 1', club: 'Club' },
    });
    const journey = [2025, 2024, 2021].map((season, i) => ({ season, finished: true, teams: [place(season, ['A', 'B', 'C'][i]!, 1)] }));
    const chart = journeyChart(journeyTable(journey));
    expect(chart.pools).toEqual(['A', 'B', 'C']);
    expect(chart.series[0]!.segments.map((s) => s.map((p) => [p.season, p.level]))).toEqual([[[2021, 2.15]], [[2024, 1.15], [2025, 0.15]]]);
    expect(chart.series[0]!.last.season).toBe(2025);
  });
});
