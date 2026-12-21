import { describe, expect, it } from 'vitest';
import type { Match, PoolData } from '../core/model.ts';
import { clubJourney, clubTitles, honours, journeyChart, journeyTable } from '../site/lib/honours.ts';
import { buildSeason } from '../site/lib/views.ts';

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
