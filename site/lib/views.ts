import type { Club, ClubsData, Leg, Match, PoolData, Team, Venue, VenuesData } from '../../core/model.ts';
import { computeStandings, type StandingRow } from '../../core/standings.ts';
import { addDays, dayOf, dayRange, longDay, timeOf, weekOf, type DayKey } from './dates.ts';
import { slugify } from '../../core/slug.ts';
import { awaitingDate, hasResult } from './match-status.ts';
import { displayName, registerBadges } from './teams.ts';
import { plural } from './words.ts';

export interface SeasonView {
  season: number;
  pools: PoolData[];
  /** Most recent collection among the pools. */
  fetchedAt: string;
  teamById: Map<string, { team: Team; pool: PoolData }>;
  /** Town and full name of the clubs, by club id; empty when data/ has no clubs file. */
  clubById: Map<string, Club>;
  /** Halls by id; empty when data/ has no halls file. */
  venueById: Map<number, Venue>;
}

export function buildSeason(pools: PoolData[], clubs?: ClubsData, venues?: VenuesData): SeasonView {
  if (pools.length === 0) {
    throw new Error('Aucune poule dans data/');
  }
  const seasons = new Set(pools.map((p) => p.season));
  if (seasons.size !== 1) {
    throw new Error(`Plusieurs saisons mélangées : ${[...seasons].join(', ')}`);
  }
  pools = pools.map((pool) => ({ ...pool, teams: pool.teams.map((team) => ({ ...team, name: displayName(team.name) })) }));
  registerBadges(pools);
  const teamById = new Map<string, { team: Team; pool: PoolData }>();
  for (const pool of pools) {
    for (const team of pool.teams) {
      if (teamById.has(team.id)) {
        throw new Error(`L'équipe ${team.id} apparaît dans deux poules`);
      }
      teamById.set(team.id, { team, pool });
    }
  }
  return {
    season: pools[0]!.season,
    pools: [...pools].sort((a, b) => a.pool.localeCompare(b.pool)),
    fetchedAt: pools.map((p) => p.fetchedAt).sort().at(-1)!,
    teamById,
    clubById: new Map((clubs?.clubs ?? []).map((club) => [club.id, club])),
    venueById: new Map((venues?.venues ?? []).map((venue) => [venue.id, venue])),
  };
}

export const seasonLabel = (season: number): string => `${season}-${season + 1}`;

export { hasResult } from './match-status.ts';

/** Sets won by each side as published, e.g. [3, 1]. */
export function setScore(m: Match): [number, number] {
  return m.score ?? [m.sets.filter(([h, a]) => h > a).length, m.sets.filter(([h, a]) => a > h).length];
}

/**
 * Result of a match for one side, following the scoring rules: a team declared forfeit loses,
 * its opponent keeps the result of the published score. After a forfeit both sides may lose.
 */
export function outcomeFor(m: Match, side: 'home' | 'away'): 'V' | 'D' | null {
  if (!hasResult(m)) return null;
  if (m.forfeit === side || m.forfeit === 'both') return 'D';
  return setScore(m)[side === 'home' ? 0 : 1] === 3 ? 'V' : 'D';
}

/** Winning side of a match, or null without a result or when both sides lost (forfeit). */
export function winnerOf(m: Match): 'home' | 'away' | null {
  if (outcomeFor(m, 'home') === 'V') return 'home';
  if (outcomeFor(m, 'away') === 'V') return 'away';
  return null;
}

export interface DatedMatch {
  match: Match;
  pool: string;
}

/** Matches of all pools whose (displayed) date falls between two days, sorted by date. */
export function matchesBetween(season: SeasonView, first: DayKey, last: DayKey): DatedMatch[] {
  return season.pools
    .flatMap((pool) => pool.matches.map((match) => ({ match, pool: pool.pool })))
    .filter(({ match }) => dayOf(match.date) >= first && dayOf(match.date) <= last)
    .sort((a, b) => a.match.date.localeCompare(b.match.date) || a.pool.localeCompare(b.pool));
}

export function groupByDay(matches: DatedMatch[]): { day: DayKey; matches: DatedMatch[] }[] {
  const groups = new Map<DayKey, DatedMatch[]>();
  for (const item of matches) {
    const day = dayOf(item.match.date);
    groups.set(day, [...(groups.get(day) ?? []), item]);
  }
  return [...groups].map(([day, list]) => ({ day, matches: list }));
}

/** Days of the matches page: the previous, current and next weeks, Monday to Sunday. */
export function matchDaysWindow(today: DayKey): { first: DayKey; last: DayKey } {
  const first = addDays(weekOf(today).start, -7);
  return { first, last: addDays(first, 20) };
}

export interface RoundView {
  leg: Leg;
  round: number;
  /** "Journée 3 aller" */
  title: string;
  /** Days of the round, from its matches that were not moved to another date. */
  dates: string;
  matches: Match[];
  /** Last day of the round, without the matches moved to another date. */
  lastDay: DayKey;
  isCurrent: boolean;
}

/**
 * Rounds of a pool in order. The current round is the first one that is not over yet
 * (its last regular date is today or later); after the season, the last one.
 */
export function roundsOf(pool: PoolData, today: DayKey): RoundView[] {
  const byRound = new Map<string, Match[]>();
  for (const match of pool.matches) {
    const key = `${match.leg}${match.round}`;
    byRound.set(key, [...(byRound.get(key) ?? []), match]);
  }
  const rounds = [...byRound.values()]
    .map((matches) => {
      const { leg, round } = matches[0]!;
      const regular = matches.filter((m) => !m.postponed?.rescheduled);
      const days = (regular.length > 0 ? regular : matches).map((m) => dayOf(m.date)).sort();
      return {
        leg,
        round,
        title: `Journée ${round} ${leg === 'A' ? 'aller' : 'retour'}`,
        dates: dayRange(days[0]!, days.at(-1)!),
        lastDay: days.at(-1)!,
        matches: [...matches].sort((a, b) => a.date.localeCompare(b.date)),
        isCurrent: false,
      };
    })
    .sort((a, b) => a.leg.localeCompare(b.leg) || a.round - b.round);
  const current = rounds.find((r) => r.lastDay >= today) ?? rounds.at(-1);
  return rounds.map((round) => ({ ...round, isCurrent: round === current }));
}

export interface TeamMatch {
  match: Match;
  atHome: boolean;
  opponent: Team;
  /** "V", "D" or null when there is no result yet. */
  outcome: 'V' | 'D' | null;
  /** Sets from the team's point of view, e.g. "3-1". */
  score: string | null;
}

export interface TeamView {
  team: Team;
  pool: PoolData;
  standing: StandingRow;
  teamsInPool: number;
  next: TeamMatch | null;
  /** Postponed matches still without a new date. */
  waiting: TeamMatch[];
  firstLeg: TeamMatch[];
  secondLeg: TeamMatch[];
}

export function teamView(season: SeasonView, teamId: string, today: DayKey): TeamView {
  const entry = season.teamById.get(teamId);
  if (!entry) {
    throw new Error(`Équipe inconnue : ${teamId}`);
  }
  const { team, pool } = entry;
  const standing = computeStandings(pool).find((row) => row.team === teamId)!;
  const teamName = new Map(pool.teams.map((t) => [t.id, t]));

  const matches: TeamMatch[] = pool.matches
    .filter((m) => m.home === teamId || m.away === teamId)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((match) => {
      const atHome = match.home === teamId;
      const winner = winnerOf(match);
      const [home, away] = setScore(match);
      return {
        match,
        atHome,
        opponent: teamName.get(atHome ? match.away : match.home)!,
        outcome: outcomeFor(match, atHome ? 'home' : 'away'),
        score: hasResult(match) ? (atHome ? `${home}-${away}` : `${away}-${home}`) : null,
      };
    });

  const isWaiting = (m: TeamMatch): boolean => m.match.status === 'postponed' && !m.match.postponed?.rescheduled;
  const byRound = (a: TeamMatch, b: TeamMatch): number => a.match.round - b.match.round;
  return {
    team,
    pool,
    standing,
    teamsInPool: pool.teams.length,
    next:
      matches.find((m) => !hasResult(m.match) && !isWaiting(m) && dayOf(m.match.date) >= today) ?? null,
    waiting: matches.filter(isWaiting),
    firstLeg: matches.filter((m) => m.match.leg === 'A').sort(byRound),
    secondLeg: matches.filter((m) => m.match.leg === 'R').sort(byRound),
  };
}

/**
 * Promotion and relegation places, from article 15 of the rules: the first two teams go up,
 * the last two go down. The top pool has no promotion and the bottom pool no relegation.
 */
/** No promotion or relegation shown: archived seasons, whose rules are not known. */
export const NO_ZONES = { up: 0, down: 0, upTo: null, downTo: null };

export function zonesOf(season: SeasonView, pool: PoolData): { up: number; down: number; upTo: string | null; downTo: string | null } {
  const letters = season.pools.map((p) => p.pool);
  const index = letters.indexOf(pool.pool);
  const upTo = index > 0 ? letters[index - 1]! : null;
  const downTo = index < letters.length - 1 ? letters[index + 1]! : null;
  return { up: upTo ? 2 : 0, down: downTo ? 2 : 0, upTo, downTo };
}

/** Results of the last matches of a team, oldest first, e.g. ["V", "D", "V"]. */
export function formOf(pool: PoolData, teamId: string, count = 5): ('V' | 'D')[] {
  return pool.matches
    .filter((m) => (m.home === teamId || m.away === teamId) && hasResult(m))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-count)
    .map((m) => outcomeFor(m, m.home === teamId ? 'home' : 'away')!);
}

/** First day after `day` with at least one match, if any. */
export function nextMatchDay(season: SeasonView, day: DayKey): DayKey | null {
  const days = season.pools
    .flatMap((p) => p.matches)
    .filter((m) => !awaitingDate(m))
    .map((m) => dayOf(m.date))
    .filter((d) => d > day)
    .sort();
  return days[0] ?? null;
}

/**
 * Next day of the championship from `today` (included), with its number of matches in all pools and the date of
 * the first one; null after the season.
 */
export function championshipDay(season: SeasonView, today: DayKey): { day: DayKey; count: number; first: string } | null {
  const day = hasMatchOn(season, today) ? today : nextMatchDay(season, today);
  if (!day) return null;
  const matches = matchesBetween(season, day, day).filter(({ match }) => !awaitingDate(match));
  return { day, count: matches.length, first: matches[0]!.match.date };
}

const hasMatchOn = (season: SeasonView, day: DayKey): boolean =>
  season.pools.some((p) => p.matches.some((m) => !awaitingDate(m) && dayOf(m.date) === day));

export interface ClubSummary {
  id: string;
  name: string;
  /** Name on the source site's clubs page, when it differs from `name`. */
  fullName: string | null;
  town: string | null;
  teams: { team: Team; pool: PoolData }[];
}

/** Clubs of the season, sorted by name, each with its teams sorted by number. */
export function clubsOf(season: SeasonView): ClubSummary[] {
  const byName = new Map<string, { team: Team; pool: PoolData }[]>();
  for (const entry of season.teamById.values()) {
    byName.set(entry.team.club, [...(byName.get(entry.team.club) ?? []), entry]);
  }
  const clubs = [...byName]
    .map(([name, teams]) => {
      const id = slugify(name);
      const info = season.clubById.get(id);
      return {
        id,
        name,
        fullName: info?.fullName && info.fullName !== name ? info.fullName : null,
        town: info?.town ?? null,
        teams: teams.sort((a, b) => a.team.name.localeCompare(b.team.name, 'fr', { numeric: true })),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  if (new Set(clubs.map((c) => c.id)).size !== clubs.length) {
    throw new Error('Deux clubs ont le même identifiant');
  }
  return clubs;
}

export interface ClubTeam {
  team: Team;
  pool: PoolData;
  standing: StandingRow;
  form: ('V' | 'D')[];
  next: TeamMatch | null;
}

export interface ClubView extends ClubSummary {
  clubTeams: ClubTeam[];
  /** Next matches of the club's teams, soonest first. */
  upcoming: DatedMatch[];
  /** Last results of the club's teams, most recent first. */
  recent: DatedMatch[];
  /** Halls where the club plays its home matches, most used first, with their town when known. */
  venues: { name: string; venue: Venue | null }[];
}

export function clubView(season: SeasonView, clubId: string, today: DayKey, limit = 6): ClubView {
  const club = clubsOf(season).find((c) => c.id === clubId);
  if (!club) {
    throw new Error(`Club inconnu : ${clubId}`);
  }
  const ids = new Set(club.teams.map(({ team }) => team.id));
  const matches = new Map<string, DatedMatch>();
  for (const { pool } of club.teams) {
    for (const match of pool.matches) {
      if (ids.has(match.home) || ids.has(match.away)) matches.set(match.id, { match, pool: pool.pool });
    }
  }
  const all = [...matches.values()];
  const venueCount = new Map<string, number>();
  const venueByName = new Map<string, Venue | null>();
  for (const { match } of all) {
    if (ids.has(match.home) && match.venue) {
      venueCount.set(match.venue, (venueCount.get(match.venue) ?? 0) + 1);
      venueByName.set(match.venue, venueByName.get(match.venue) ?? venueOf(season, match));
    }
  }

  return {
    ...club,
    clubTeams: club.teams.map(({ team, pool }) => {
      const view = teamView(season, team.id, today);
      return { team, pool, standing: view.standing, form: formOf(pool, team.id), next: view.next };
    }),
    upcoming: all
      .filter(({ match }) => !hasResult(match) && !awaitingDate(match))
      .filter(({ match }) => dayOf(match.date) >= today)
      .sort((a, b) => a.match.date.localeCompare(b.match.date))
      .slice(0, limit),
    recent: all
      .filter(({ match }) => hasResult(match))
      .sort((a, b) => b.match.date.localeCompare(a.match.date))
      .slice(0, limit),
    venues: [...venueCount].sort((a, b) => b[1] - a[1]).map(([name]) => ({ name, venue: venueByName.get(name) ?? null })),
  };
}

/** Matches of a club grouped by day, in the list's order, with how many of each day the club hosts. */
export function clubMatchDays(club: ClubSummary, matches: DatedMatch[]): { day: DayKey; matches: DatedMatch[]; atHome: number }[] {
  const ids = new Set(club.teams.map(({ team }) => team.id));
  return groupByDay(matches).map((group) => ({ ...group, atHome: group.matches.filter(({ match }) => ids.has(match.home)).length }));
}

export interface ClubFigures {
  won: number;
  played: number;
  setsWon: number;
  setsLost: number;
  /** Teams in a promotion or relegation place (none without zones, as in archives). */
  up: number;
  down: number;
  /** Best rank among the club's teams, with its pool. */
  best: { rank: number; pool: string };
}

/** Promotion or relegation place of a rank in a pool of `size` teams, or null between the two zones. */
export function zoneOf(rank: number, size: number, zones: { up: number; down: number }): 'up' | 'down' | null {
  if (rank <= zones.up) return 'up';
  if (rank > size - zones.down) return 'down';
  return null;
}

/** Season record of a club: its teams' wins (a match between two of them counts a win and a loss), zones, best rank. */
export function clubFigures(club: ClubView, zonesOf: (pool: PoolData) => { up: number; down: number }): ClubFigures {
  let won = 0;
  let played = 0;
  let setsWon = 0;
  let setsLost = 0;
  let up = 0;
  let down = 0;
  for (const { pool, standing } of club.clubTeams) {
    won += standing.won;
    played += standing.played;
    setsWon += standing.setsWon;
    setsLost += standing.setsLost;
    const zone = zoneOf(standing.rank, pool.teams.length, zonesOf(pool));
    if (zone === 'up') up++;
    else if (zone === 'down') down++;
  }
  const best = [...club.clubTeams].sort((a, b) => a.standing.rank - b.standing.rank || a.pool.pool.localeCompare(b.pool.pool))[0]!;
  return { won, played, setsWon, setsLost, up, down, best: { rank: best.standing.rank, pool: best.pool.pool } };
}

/** Clubs grouped by town, towns in alphabetical order; clubs without a known town come last. */
export function clubsByTown(season: SeasonView): { town: string | null; clubs: ClubSummary[] }[] {
  const groups = new Map<string | null, ClubSummary[]>();
  for (const club of clubsOf(season)) {
    groups.set(club.town, [...(groups.get(club.town) ?? []), club]);
  }
  return [...groups]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b, 'fr')))
    .map(([town, clubs]) => ({ town, clubs }));
}

/** Head line of the clubs page, for all pools or a single one. */
export function clubsCount(clubs: number, teams: number, pool = '', order: 'town' | 'name' = 'town'): string {
  const sorted = order === 'town' ? 'rangés par commune' : 'par ordre alphabétique';
  return `${plural(clubs, 'club')} et ${plural(teams, 'équipe')}${pool ? ` de la poule ${pool}` : ''}, ${sorted}.`;
}

/** Hall of a match, with its town, when the halls file knows it. */
export function venueOf(season: SeasonView, match: Match): Venue | null {
  return match.venueId === null ? null : (season.venueById.get(match.venueId) ?? null);
}

/** What the "my team" page shows after the next match: the following ones and the last results, newest first. */
export function teamHighlights(view: TeamView, following = 2, recent = 3): { following: TeamMatch[]; recent: TeamMatch[] } {
  const all = [...view.firstLeg, ...view.secondLeg].sort((a, b) => a.match.date.localeCompare(b.match.date));
  const nextIndex = view.next ? all.indexOf(view.next) : -1;
  const isWaiting = (m: TeamMatch): boolean => m.match.status === 'postponed' && !m.match.postponed?.rescheduled;
  return {
    following:
      nextIndex < 0 ? [] : all.slice(nextIndex + 1).filter((m) => m.outcome === null && !isWaiting(m) && m.match.status !== 'missing').slice(0, following),
    recent: all.filter((m) => m.outcome !== null).reverse().slice(0, recent),
  };
}

/** A match of the season by id, with its pool. */
export function matchById(season: SeasonView, matchId: string): { match: Match; pool: PoolData } {
  for (const pool of season.pools) {
    const match = pool.matches.find((m) => m.id === matchId);
    if (match) return { match, pool };
  }
  throw new Error(`Match inconnu : ${matchId}`);
}

/** The other leg between the same two teams (return match of a first-leg match, and the reverse). */
export function otherLegOf(pool: PoolData, match: Match): Match | null {
  return pool.matches.find((m) => m.home === match.away && m.away === match.home) ?? null;
}

/** Whether a match is still to be played on a known date: the page then puts directions and calendar first. */
export const isUpcoming = (match: Match): boolean =>
  match.status === 'scheduled' || (match.status === 'postponed' && match.postponed?.rescheduled === true);

export interface SeasonRecord {
  season: number;
  pool: string;
  /** Name of the team that season. */
  name: string;
  rank: number;
  teamsInPool: number;
  points: number;
  won: number;
  played: number;
}

/**
 * Place of every team in each season, by team id, most recent season first. A team is followed
 * across seasons by its id, that is by its name: a club that renumbers its teams mixes their histories.
 */
export function teamHistories(seasons: SeasonView[]): Map<string, SeasonRecord[]> {
  const histories = new Map<string, SeasonRecord[]>();
  for (const season of [...seasons].sort((a, b) => b.season - a.season)) {
    for (const pool of season.pools) {
      for (const row of computeStandings(pool)) {
        histories.set(row.team, [
          ...(histories.get(row.team) ?? []),
          {
            season: season.season,
            pool: pool.pool,
            name: row.name,
            rank: row.rank,
            teamsInPool: pool.teams.length,
            points: row.points,
            won: row.won,
            played: row.played,
          },
        ]);
      }
    }
  }
  return histories;
}

export interface PreviewSide {
  team: Team;
  standing: StandingRow;
  /** Last results, oldest first, as in the form shown elsewhere. */
  form: TeamMatch[];
}

export interface PreviewRow {
  label: string;
  home: string;
  away: string;
  /** Side with the better figure, or null when they are equal. */
  better: 'home' | 'away' | null;
}

/**
 * Form of the two teams before a match: their last results and their figures side by side,
 * with the better side of each figure (a lower rank, more points, a better win rate, larger differences).
 */
export function matchPreview(season: SeasonView, match: Match, today: DayKey, count = 5): { home: PreviewSide; away: PreviewSide; rows: PreviewRow[] } {
  const side = (teamId: string): PreviewSide => {
    const view = teamView(season, teamId, today);
    const played = [...view.firstLeg, ...view.secondLeg]
      .filter((m) => m.outcome !== null)
      .sort((a, b) => a.match.date.localeCompare(b.match.date));
    return { team: view.team, standing: view.standing, form: played.slice(-count) };
  };
  const home = side(match.home);
  const away = side(match.away);
  const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
  const compare = (a: number, b: number, higherIsBetter = true): 'home' | 'away' | null =>
    a === b ? null : a > b === higherIsBetter ? 'home' : 'away';
  const rate = (s: StandingRow): number => (s.played === 0 ? 0 : s.won / s.played);
  const [h, a] = [home.standing, away.standing];
  const rows: PreviewRow[] = [
    { label: 'Classement', home: h.rank === 1 ? '1er' : `${h.rank}e`, away: a.rank === 1 ? '1er' : `${a.rank}e`, better: compare(h.rank, a.rank, false) },
    { label: 'Points', home: String(h.points), away: String(a.points), better: compare(h.points, a.points) },
    { label: 'Victoires', home: `${h.won} sur ${h.played}`, away: `${a.won} sur ${a.played}`, better: compare(rate(h), rate(a)) },
    { label: 'Sets', home: signed(h.setsWon - h.setsLost), away: signed(a.setsWon - a.setsLost), better: compare(h.setsWon - h.setsLost, a.setsWon - a.setsLost) },
    {
      label: 'Points marqués',
      home: signed(h.pointsWon - h.pointsLost),
      away: signed(a.pointsWon - a.pointsLost),
      better: compare(h.pointsWon - h.pointsLost, a.pointsWon - a.pointsLost),
    },
  ];
  return { home, away, rows };
}

/** Matches of one day, by time. */
export interface DayOfMatches {
  day: DayKey;
  matches: DatedMatch[];
}

function byDayOf(list: DatedMatch[], newestDayFirst: boolean): DayOfMatches[] {
  const days = new Map<DayKey, DatedMatch[]>();
  for (const item of list) {
    const day = dayOf(item.match.date);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  return [...days]
    .sort(([a], [b]) => (newestDayFirst ? b.localeCompare(a) : a.localeCompare(b)))
    .map(([day, matches]) => ({
      day,
      matches: matches.sort((a, b) => a.match.date.localeCompare(b.match.date) || a.pool.localeCompare(b.pool)),
    }));
}

const allMatches = (season: SeasonView): DatedMatch[] =>
  season.pools.flatMap((pool) => pool.matches.map((match) => ({ match, pool: pool.pool })));

/** The most recent results of all pools, grouped by day, most recent day first. */
export function latestResults(season: SeasonView, limit = 8): DayOfMatches[] {
  const played = allMatches(season)
    .filter(({ match }) => hasResult(match))
    .sort((a, b) => b.match.date.localeCompare(a.match.date))
    .slice(0, limit);
  return byDayOf(played, true);
}

/** The next matches of all pools on a known date, from `today`, grouped by day. */
export function nextMatches(season: SeasonView, today: DayKey, limit = 8): DayOfMatches[] {
  const coming = allMatches(season)
    .filter(({ match }) => isUpcoming(match) && dayOf(match.date) >= today)
    .sort((a, b) => a.match.date.localeCompare(b.match.date) || a.pool.localeCompare(b.pool))
    .slice(0, limit);
  return byDayOf(coming, false);
}

/** Matches played (with a result) and scheduled in the season. */
export function seasonProgress(season: SeasonView): { played: number; total: number } {
  const matches = allMatches(season);
  return { played: matches.filter(({ match }) => hasResult(match)).length, total: matches.length };
}

/** First teams of each pool; none for a pool where no match has been played yet. */
export function poolLeaders(season: SeasonView, count = 3): { pool: PoolData; rows: StandingRow[] }[] {
  return season.pools.map((pool) => {
    const rows = computeStandings(pool);
    return { pool, rows: rows.some((row) => row.played > 0) ? rows.slice(0, count) : [] };
  });
}

/**
 * Teams on a run of wins of at least `min` matches, longest first. A forfeit counts as a loss for
 * the team declared forfeit, as in the standings.
 */
export function winningStreaks(season: SeasonView, min = 3, limit = 5): { team: Team; pool: string; wins: number }[] {
  const streaks: { team: Team; pool: string; wins: number }[] = [];
  for (const pool of season.pools) {
    for (const team of pool.teams) {
      const outcomes = pool.matches
        .filter((m) => (m.home === team.id || m.away === team.id) && hasResult(m))
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((m) => outcomeFor(m, m.home === team.id ? 'home' : 'away'));
      let wins = 0;
      while (wins < outcomes.length && outcomes[outcomes.length - 1 - wins] === 'V') wins++;
      if (wins >= min) streaks.push({ team, pool: pool.pool, wins });
    }
  }
  return streaks.sort((a, b) => b.wins - a.wins || a.team.name.localeCompare(b.team.name, 'fr', { numeric: true })).slice(0, limit);
}

export interface Meeting {
  season: number;
  pool: string;
  match: Match;
  home: Team;
  away: Team;
  winner: 'home' | 'away' | null;
}

export interface HeadToHead {
  /** Played meetings, most recent first. */
  meetings: Meeting[];
  /** Wins of the first and of the second team. */
  wins: [number, number];
}

/**
 * Played meetings of two teams in every season, most recent first, without the match being shown.
 * Teams of earlier seasons are recognised by their name, as in the team histories.
 */
export function headToHead(seasons: SeasonView[], first: string, second: string, exceptMatchId: string): HeadToHead {
  const meetings: Meeting[] = [];
  for (const season of seasons) {
    for (const pool of season.pools) {
      const teams = new Map(pool.teams.map((t) => [t.id, t]));
      for (const match of pool.matches) {
        const pair = (match.home === first && match.away === second) || (match.home === second && match.away === first);
        if (!pair || match.id === exceptMatchId || !hasResult(match)) continue;
        meetings.push({ season: season.season, pool: pool.pool, match, home: teams.get(match.home)!, away: teams.get(match.away)!, winner: winnerOf(match) });
      }
    }
  }
  meetings.sort((a, b) => b.match.date.localeCompare(a.match.date));
  const winsOf = (id: string): number => meetings.filter((m) => m.winner !== null && m[m.winner].id === id).length;
  return { meetings, wins: [winsOf(first), winsOf(second)] };
}

/** Rows of the standings around some teams, each with `around` neighbours above and below; `null` marks rows left out. */
export function standingsExcerpt(rows: StandingRow[], teamIds: string[], around = 1): (StandingRow | null)[] {
  const kept = new Set<number>();
  rows.forEach((row, index) => {
    if (!teamIds.includes(row.team)) return;
    for (let i = Math.max(0, index - around); i <= Math.min(rows.length - 1, index + around); i++) kept.add(i);
  });
  const excerpt: (StandingRow | null)[] = [];
  rows.forEach((row, index) => {
    if (kept.has(index)) excerpt.push(row);
    else if (excerpt.at(-1) !== null) excerpt.push(null);
  });
  return excerpt;
}

export interface RankChange {
  /** `null` when no result of the pool comes before the match: every team was level and the rank meant nothing. */
  before: number | null;
  after: number;
  /** Points won with this match. */
  points: number;
}

/**
 * Effect of a played match on the standings: the rank of each side among the results dated before it,
 * then with it, and the points it brought.
 */
export function standingsImpact(pool: PoolData, match: Match): { home: RankChange; away: RankChange } {
  const at = Date.parse(match.date);
  const earlier = pool.matches.filter((m) => m.id !== match.id && hasResult(m) && Date.parse(m.date) < at);
  const before = computeStandings({ ...pool, matches: earlier });
  const after = computeStandings({ ...pool, matches: [...earlier, match] });
  const change = (team: string): RankChange => {
    const b = before.find((r) => r.team === team)!;
    const a = after.find((r) => r.team === team)!;
    return { before: earlier.length === 0 ? null : b.rank, after: a.rank, points: a.points - b.points };
  };
  return { home: change(match.home), away: change(match.away) };
}

/** One-line summary of a match, for the description shown when its page is shared. */
export function matchSummary(match: Match, pool: string, home: Team, away: Team, venue: Venue | null): string {
  const legLabel = match.leg === 'A' ? 'aller' : 'retour';
  const where = `Poule ${pool}, journée ${match.round} ${legLabel}.`;
  if (hasResult(match)) {
    const [h, a] = setScore(match);
    const sets = match.sets.length > 0 ? ` (${match.sets.map(([x, y]) => `${x}-${y}`).join(', ')})` : '';
    return `${home.name} ${h}-${a} ${away.name}${sets}. ${where}`;
  }
  if (awaitingDate(match)) return `Match reporté, nouvelle date à fixer. ${where}`;
  const day = longDay(dayOf(match.date));
  const place = venue ? `${venue.name}, ${venue.town}` : match.venue;
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} à ${timeOf(match.date)}, ${place}. ${where}`;
}
