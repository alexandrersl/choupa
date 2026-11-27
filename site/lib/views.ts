import type { Leg, Match, PoolData, Team } from '../../core/model.ts';
import { computeStandings, type StandingRow } from '../../core/standings.ts';
import { dayOf, dayRange, weekOf, type DayKey } from './dates.ts';

export interface SeasonView {
  season: number;
  pools: PoolData[];
  /** Most recent collection among the pools. */
  fetchedAt: string;
  teamById: Map<string, { team: Team; pool: PoolData }>;
}

export function buildSeason(pools: PoolData[]): SeasonView {
  if (pools.length === 0) {
    throw new Error('Aucune poule dans data/');
  }
  const seasons = new Set(pools.map((p) => p.season));
  if (seasons.size !== 1) {
    throw new Error(`Plusieurs saisons mélangées : ${[...seasons].join(', ')}`);
  }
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
  };
}

export const seasonLabel = (season: number): string => `${season}-${season + 1}`;

const hasResult = (m: Match): boolean => m.status === 'validated' || m.status === 'played';

/** Sets won by each side, e.g. [3, 1]. */
export function setScore(m: Match): [number, number] {
  return [m.sets.filter(([h, a]) => h > a).length, m.sets.filter(([h, a]) => a > h).length];
}

/** Winner of a match with a result, following the scoring rules (a forfeit loses). */
export function winnerOf(m: Match): 'home' | 'away' | null {
  if (!hasResult(m)) return null;
  if (m.forfeit) return m.forfeit === 'home' ? 'away' : 'home';
  const [home, away] = setScore(m);
  return home > away ? 'home' : 'away';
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

export function currentWeek(today: DayKey): { start: DayKey; end: DayKey } {
  return weekOf(today);
}

export interface RoundView {
  leg: Leg;
  round: number;
  /** "Journée 3 aller" */
  title: string;
  /** Days of the round, from its matches that were not moved to another date. */
  dates: string;
  matches: Match[];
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
  return rounds.map(({ lastDay: _, ...round }, index) => ({ ...round, isCurrent: rounds[index] === current }));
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
        outcome: winner === null ? null : (winner === 'home') === atHome ? 'V' : 'D',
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
    .filter((m) => (m.home === teamId || m.away === teamId) && winnerOf(m) !== null)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-count)
    .map((m) => ((winnerOf(m) === 'home') === (m.home === teamId) ? 'V' : 'D'));
}

/** First day after `day` with at least one match, if any. */
export function nextMatchDay(season: SeasonView, day: DayKey): DayKey | null {
  const days = season.pools
    .flatMap((p) => p.matches)
    .filter((m) => !(m.status === 'postponed' && !m.postponed?.rescheduled))
    .map((m) => dayOf(m.date))
    .filter((d) => d > day)
    .sort();
  return days[0] ?? null;
}
