import type { Team } from '../../core/model.ts';
import { computeStandings } from '../../core/standings.ts';
import { slugify } from '../../core/slug.ts';
import { hasResult } from './match-status.ts';
import type { SeasonView } from './views.ts';

export interface PoolPlace {
  season: number;
  pool: string;
  team: Team;
  rank: number;
  teamsInPool: number;
  points: number;
  won: number;
  played: number;
}

export interface SeasonHonours {
  season: number;
  /** Every match of the season has a result: the first of each pool is its champion. */
  finished: boolean;
  /** First team of each pool, in pool order. */
  champions: PoolPlace[];
}

/** A season is over once no match is left without a result (postponed, scheduled or never entered). */
export const seasonFinished = (season: SeasonView): boolean => season.pools.every((pool) => pool.matches.every(hasResult));

function placesOf(season: SeasonView): PoolPlace[] {
  return season.pools.flatMap((pool) => {
    const teams = new Map(pool.teams.map((t) => [t.id, t]));
    return computeStandings(pool).map((row) => ({
      season: season.season,
      pool: pool.pool,
      team: teams.get(row.team)!,
      rank: row.rank,
      teamsInPool: pool.teams.length,
      points: row.points,
      won: row.won,
      played: row.played,
    }));
  });
}

/** Champion of each pool of each season, most recent season first, from the recomputed standings. */
export function honours(seasons: SeasonView[]): SeasonHonours[] {
  return [...seasons]
    .sort((a, b) => b.season - a.season)
    .map((season) => ({ season: season.season, finished: seasonFinished(season), champions: placesOf(season).filter((p) => p.rank === 1 && p.played > 0) }));
}

export interface ClubTitles {
  id: string;
  name: string;
  /** Pool titles of finished seasons, most recent first. */
  titles: PoolPlace[];
}

/**
 * Clubs with at least one pool title in a finished season: most titles first, then titles in the
 * stronger pools (A before B), then name. Clubs are recognised by the name of their teams.
 */
export function clubTitles(list: SeasonHonours[]): ClubTitles[] {
  const clubs = new Map<string, ClubTitles>();
  for (const place of list.filter((s) => s.finished).flatMap((s) => s.champions)) {
    const id = slugify(place.team.club);
    const club = clubs.get(id) ?? { id, name: place.team.club, titles: [] };
    club.titles.push(place);
    clubs.set(id, club);
  }
  const pools = (c: ClubTitles): string => c.titles.map((t) => t.pool).sort().join('');
  return [...clubs.values()].sort(
    (a, b) => b.titles.length - a.titles.length || pools(a).localeCompare(pools(b)) || a.name.localeCompare(b.name, 'fr'),
  );
}

export interface JourneySeason {
  season: number;
  finished: boolean;
  /** The club's teams that season, by pool then name. */
  teams: PoolPlace[];
}

/** Place of each team of a club in every season, most recent first; seasons without a team are left out. */
export function clubJourney(seasons: SeasonView[], clubId: string): JourneySeason[] {
  return [...seasons]
    .sort((a, b) => b.season - a.season)
    .map((season) => ({
      season: season.season,
      finished: seasonFinished(season),
      teams: placesOf(season)
        .filter((p) => slugify(p.team.club) === clubId)
        .sort((a, b) => a.pool.localeCompare(b.pool) || a.team.name.localeCompare(b.team.name, 'fr', { numeric: true })),
    }))
    .filter((s) => s.teams.length > 0);
}

export interface JourneyCell {
  place: PoolPlace;
  /** Pool change since the previous season of the table for the team with the same number. */
  move: 'up' | 'down' | null;
  first: boolean;
}

export interface JourneyTable {
  /** Team numbers, "" for a team named without one. */
  columns: string[];
  rows: { season: number; finished: boolean; cells: (JourneyCell | null)[] }[];
  titles: number;
  /** Seasons with at least one team in pool A. */
  seasonsInA: number;
  /** Best final place: the strongest pool, then the best rank, finished seasons only. */
  best: PoolPlace | null;
}

const numberOf = (name: string): string => /(\d+)(?:\s*\([^()]*\))?$/.exec(name)?.[1] ?? '';

/**
 * A club's journey as a table, a column per team number. A team is followed by its number: when a club
 * enters or withdraws a team, the numbers of the others may shift, which the table does not detect.
 */
export function journeyTable(journey: JourneySeason[]): JourneyTable {
  const columns = [...new Set(journey.flatMap((s) => s.teams.map((t) => numberOf(t.team.name))))].sort((a, b) => Number(a) - Number(b));
  const rows = journey.map((s) => ({
    season: s.season,
    finished: s.finished,
    cells: columns.map((n): JourneyCell | null => {
      const place = s.teams.find((t) => numberOf(t.team.name) === n);
      return place ? { place, move: null, first: s.finished && place.rank === 1 && place.played > 0 } : null;
    }),
  }));
  rows.forEach((row, i) => {
    const before = rows[i + 1];
    if (!before) return;
    row.cells.forEach((cell, c) => {
      const previous = before.cells[c];
      if (!cell || !previous || cell.place.pool === previous.place.pool) return;
      cell.move = cell.place.pool < previous.place.pool ? 'up' : 'down';
    });
  });
  const done = journey.filter((s) => s.finished).flatMap((s) => s.teams.filter((t) => t.played > 0));
  const best = [...done].sort((a, b) => a.pool.localeCompare(b.pool) || a.rank - b.rank || b.season - a.season)[0] ?? null;
  return {
    columns,
    rows,
    titles: done.filter((t) => t.rank === 1).length,
    seasonsInA: journey.filter((s) => s.teams.some((t) => t.pool === 'A')).length,
    best,
  };
}

export interface JourneyPoint {
  season: number;
  /** Height in pools from the top of pool A: the pool's index plus the place within it, kept off the edges (1.15 for 1st in B, 1.85 for last). */
  level: number;
  first: boolean;
  label: string;
}

export interface JourneyChart {
  firstSeason: number;
  lastSeason: number;
  /** Pool letters from A to the weakest pool the club played in. */
  pools: string[];
  /** One line per team number, cut where a season is missing (no team, or no archives). */
  series: { number: string; segments: JourneyPoint[][]; last: JourneyPoint }[];
}

/** The journey table drawn as lines: seasons from left to right, pool A at the top. */
export function journeyChart(table: JourneyTable): JourneyChart {
  const rows = [...table.rows].sort((a, b) => a.season - b.season);
  const letters = rows.flatMap((r) => r.cells.flatMap((c) => (c ? [c.place.pool] : [])));
  const weakest = letters.sort().at(-1) ?? 'A';
  const pools = Array.from({ length: weakest.charCodeAt(0) - 64 }, (_, i) => String.fromCharCode(65 + i));
  const series = table.columns.map((number, column) => {
    const segments: JourneyPoint[][] = [];
    let previous: number | null = null;
    for (const row of rows) {
      const cell = row.cells[column];
      if (!cell) {
        previous = null;
        continue;
      }
      const { place } = cell;
      const point = {
        season: row.season,
        level: place.pool.charCodeAt(0) - 65 + 0.15 + (0.7 * (place.rank - 1)) / Math.max(1, place.teamsInPool - 1),
        first: cell.first,
        label: `${place.team.name}, ${row.season}-${row.season + 1} : poule ${place.pool}, ${place.played > 0 ? `${place.rank}${place.rank === 1 ? 'er' : 'e'}` : 'pas encore classée'}`,
      };
      if (previous === row.season - 1) segments.at(-1)!.push(point);
      else segments.push([point]);
      previous = row.season;
    }
    return { number, segments, last: segments.at(-1)!.at(-1)! };
  });
  return { firstSeason: rows[0]!.season, lastSeason: rows.at(-1)!.season, pools, series };
}
