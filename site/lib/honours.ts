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
