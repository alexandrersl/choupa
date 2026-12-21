import type { Match, PoolData, Team } from '../../core/model.ts';
import { computeStandings, type StandingRow } from '../../core/standings.ts';
import { addDays, dayOf, type DayKey } from './dates.ts';
import { awaitingDate, hasResult } from './match-status.ts';
import { setScore, winnerOf, type DatedMatch, type SeasonView } from './views.ts';

/** A team beating one at least this many places above it is a surprise. */
export const UPSET_GAP = 3;
/** Before this many matches each, ranks say too little for a surprise. */
const UPSET_MIN_PLAYED = 3;
/** Days after which an evening is no longer news on the home page (Thursday evening still shows on Monday). */
export const EVENING_MAX_AGE = 4;

export interface LeaderChange {
  pool: string;
  leader: Team;
  previous: Team;
}

export interface Upset {
  pool: string;
  match: Match;
  winner: Team;
  loser: Team;
  /** Ranks before the match. */
  winnerRank: number;
  loserRank: number;
  /** Sets of the winner and the loser, e.g. [3, 1]. */
  score: [number, number];
}

export interface Tiebreak {
  pool: string;
  match: Match;
  winner: Team;
  loser: Team;
}

export interface EveningRecap {
  day: DayKey;
  /** Matches of the evening, results first then, once the day is over, those still waiting for one, by time. */
  matches: DatedMatch[];
  results: number;
  leaders: LeaderChange[];
  upsets: Upset[];
  /** Matches won in five sets, surprises left out (already told). */
  tiebreaks: Tiebreak[];
}

const leaderOf = (rows: StandingRow[]): string | null => (rows[0] && rows[0].played > 0 ? rows[0].team : null);

function leaderChange(pool: PoolData, day: DayKey, team: (id: string) => Team): LeaderChange | null {
  const before = pool.matches.filter((m) => hasResult(m) && dayOf(m.date) < day);
  const after = pool.matches.filter((m) => hasResult(m) && dayOf(m.date) <= day);
  if (before.length === 0 || after.length === before.length) return null;
  const previous = leaderOf(computeStandings({ ...pool, matches: before }));
  const leader = leaderOf(computeStandings({ ...pool, matches: after }));
  if (!previous || !leader || previous === leader) return null;
  return { pool: pool.pool, leader: team(leader), previous: team(previous) };
}

function upsetIn(pool: PoolData, match: Match, team: (id: string) => Team): Upset | null {
  const side = winnerOf(match);
  if (!side || match.forfeit) return null;
  const at = Date.parse(match.date);
  const earlier = pool.matches.filter((m) => m.id !== match.id && hasResult(m) && Date.parse(m.date) < at);
  const rows = computeStandings({ ...pool, matches: earlier });
  const winnerId = side === 'home' ? match.home : match.away;
  const loserId = side === 'home' ? match.away : match.home;
  const winner = rows.find((r) => r.team === winnerId)!;
  const loser = rows.find((r) => r.team === loserId)!;
  if (winner.played < UPSET_MIN_PLAYED || loser.played < UPSET_MIN_PLAYED) return null;
  if (winner.rank - loser.rank < UPSET_GAP) return null;
  const [home, away] = setScore(match);
  return {
    pool: pool.pool,
    match,
    winner: team(winnerId),
    loser: team(loserId),
    winnerRank: winner.rank,
    loserRank: loser.rank,
    score: side === 'home' ? [home, away] : [away, home],
  };
}

/**
 * The latest evening with a result, from `today` back to `EVENING_MAX_AGE` days before: its matches and what
 * stood out (new pool leader, surprises, five-set matches). `null` when no result is that recent.
 */
export function lastEvening(season: SeasonView, today: DayKey): EveningRecap | null {
  const all = season.pools.flatMap((pool) => pool.matches.map((match) => ({ match, pool })));
  const day = all
    .filter(({ match }) => hasResult(match) && dayOf(match.date) <= today)
    .map(({ match }) => dayOf(match.date))
    .sort()
    .at(-1);
  if (!day || day < addDays(today, -EVENING_MAX_AGE)) return null;
  const team = (id: string): Team => season.teamById.get(id)!.team;
  const ofDay = all
    .filter(({ match }) => dayOf(match.date) === day && !awaitingDate(match) && (day < today || hasResult(match)))
    .sort(
      (a, b) =>
        Number(hasResult(b.match)) - Number(hasResult(a.match)) ||
        a.match.date.localeCompare(b.match.date) ||
        a.pool.pool.localeCompare(b.pool.pool),
    );
  const played = ofDay.filter(({ match }) => hasResult(match));
  const upsets = played.flatMap(({ match, pool }) => upsetIn(pool, match, team) ?? []);
  const tiebreaks = played
    .filter(({ match }) => match.sets.length === 5 && !match.forfeit && !upsets.some((u) => u.match.id === match.id))
    .map(({ match, pool }) => {
      const home = winnerOf(match) === 'home';
      return { pool: pool.pool, match, winner: team(home ? match.home : match.away), loser: team(home ? match.away : match.home) };
    });
  return {
    day,
    matches: ofDay.map(({ match, pool }) => ({ match, pool: pool.pool })),
    results: played.length,
    leaders: season.pools.flatMap((pool) => leaderChange(pool, day, team) ?? []),
    upsets,
    tiebreaks,
  };
}
