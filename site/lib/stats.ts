import type { Match, PoolData, Team } from '../../core/model.ts';
import { hasResult } from './match-status.ts';
import { outcomeFor, setScore } from './views.ts';

export interface WinRecord {
  won: number;
  played: number;
}

export interface TeamStats {
  team: Team;
  pool: string;
  home: WinRecord;
  away: WinRecord;
  /**
   * Sets and points of the matches played out. Forfeits are left out: their sets are often a 25-0
   * placeholder, and a forfeit declared after the match rewrites its result.
   */
  sets: number;
  pointsFor: number;
  pointsAgainst: number;
  fiveSets: WinRecord;
  /** Wins 3-0. */
  sweeps: number;
  longestWinRun: number;
  /** Run of wins or losses at the end of the matches played so far. */
  currentRun: { outcome: 'V' | 'D'; length: number } | null;
}

const playedOut = (m: Match): boolean => hasResult(m) && m.forfeit === null && m.sets.length > 0;

/** Figures of each team of a pool, from the matches with a result, in date order. */
export function teamStats(pool: PoolData): TeamStats[] {
  return pool.teams.map((team) => {
    const stats: TeamStats = {
      team,
      pool: pool.pool,
      home: { won: 0, played: 0 },
      away: { won: 0, played: 0 },
      sets: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      fiveSets: { won: 0, played: 0 },
      sweeps: 0,
      longestWinRun: 0,
      currentRun: null,
    };
    const matches = pool.matches
      .filter((m) => (m.home === team.id || m.away === team.id) && hasResult(m))
      .sort((a, b) => a.date.localeCompare(b.date));
    let wins = 0;
    for (const match of matches) {
      const side = match.home === team.id ? 'home' : 'away';
      const won = outcomeFor(match, side) === 'V';
      stats[side].played += 1;
      stats[side].won += won ? 1 : 0;
      wins = won ? wins + 1 : 0;
      stats.longestWinRun = Math.max(stats.longestWinRun, wins);
      const outcome = won ? 'V' : 'D';
      stats.currentRun = stats.currentRun?.outcome === outcome ? { outcome, length: stats.currentRun.length + 1 } : { outcome, length: 1 };
      if (!playedOut(match)) continue;
      const mine = side === 'home' ? 0 : 1;
      stats.sets += match.sets.length;
      stats.pointsFor += match.sets.reduce((sum, set) => sum + set[mine], 0);
      stats.pointsAgainst += match.sets.reduce((sum, set) => sum + set[1 - mine]!, 0);
      if (match.sets.length === 5) {
        stats.fiveSets.played += 1;
        stats.fiveSets.won += won ? 1 : 0;
      }
      const [h, a] = setScore(match);
      if (won && Math.min(h, a) === 0) stats.sweeps += 1;
    }
    return stats;
  });
}

export interface Leader {
  stats: TeamStats;
  /** Rank among the teams of the board; teams level on the figure share it. */
  rank: number;
  value: string;
  detail: string;
  /** For a run of wins: whether it is still going on. */
  ongoing?: boolean;
}

export interface Board {
  id: string;
  title: string;
  /** What the figure measures, under the title. */
  hint: string;
  leaders: Leader[];
}

const decimal = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const byName = (a: TeamStats, b: TeamStats): number => a.team.name.localeCompare(b.team.name, 'fr', { numeric: true });

/**
 * Teams with enough matches for a share or an average to mean something: at least half the count of the
 * team that has the most. Early in the season, a team with one home win would otherwise top the board.
 */
function qualified(stats: TeamStats[], count: (s: TeamStats) => number): TeamStats[] {
  const most = Math.max(0, ...stats.map(count));
  return stats.filter((s) => count(s) > 0 && count(s) >= most / 2);
}

function board(
  id: string,
  title: string,
  hint: string,
  candidates: TeamStats[],
  score: (s: TeamStats) => number,
  show: (s: TeamStats) => { value: string; detail: string; ongoing?: boolean },
  limit: number,
  tieBreak: (a: TeamStats, b: TeamStats) => number = () => 0,
): Board {
  const sorted = [...candidates].sort((a, b) => score(b) - score(a) || tieBreak(a, b) || byName(a, b));
  const leaders = sorted.slice(0, limit).map((stats) => ({
    stats,
    rank: 1 + sorted.filter((other) => score(other) > score(stats) || (score(other) === score(stats) && tieBreak(other, stats) < 0)).length,
    ...show(stats),
  }));
  return { id, title, hint, leaders };
}

const share = (r: WinRecord): number => (r.played === 0 ? 0 : r.won / r.played);
const plural = (n: number, one: string, many: string): string => (n > 1 ? many : one);

/**
 * Leader boards of a group of teams (a pool, or every pool of a season): best attack and defence per set,
 * home and away wins, five-set matches, longest runs of wins and 3-0 wins.
 */
export function leaderBoards(stats: TeamStats[], limit = 5): Board[] {
  const withSets = qualified(stats, (s) => s.sets);
  const perSet = (points: number, s: TeamStats): number => points / s.sets;
  return [
    board(
      'attaque',
      'Meilleure attaque',
      'Points marqués par set',
      withSets,
      (s) => perSet(s.pointsFor, s),
      (s) => ({ value: decimal.format(perSet(s.pointsFor, s)), detail: `${s.pointsFor} points en ${s.sets} sets` }),
      limit,
    ),
    board(
      'defense',
      'Meilleure défense',
      'Points encaissés par set',
      withSets,
      (s) => -perSet(s.pointsAgainst, s),
      (s) => ({ value: decimal.format(perSet(s.pointsAgainst, s)), detail: `${s.pointsAgainst} points en ${s.sets} sets` }),
      limit,
    ),
    board(
      'domicile',
      'À domicile',
      'Part des matchs gagnés à domicile',
      qualified(stats, (s) => s.home.played),
      (s) => share(s.home),
      (s) => ({ value: `${s.home.won}/${s.home.played}`, detail: `${plural(s.home.won, 'victoire', 'victoires')} à domicile` }),
      limit,
      (a, b) => b.home.won - a.home.won,
    ),
    board(
      'exterieur',
      'À l’extérieur',
      'Part des matchs gagnés à l’extérieur',
      qualified(stats, (s) => s.away.played),
      (s) => share(s.away),
      (s) => ({ value: `${s.away.won}/${s.away.played}`, detail: `${plural(s.away.won, 'victoire', 'victoires')} à l’extérieur` }),
      limit,
      (a, b) => b.away.won - a.away.won,
    ),
    board(
      'cinq-sets',
      'Au tie-break',
      'Matchs en 5 sets gagnés',
      stats.filter((s) => s.fiveSets.won > 0),
      (s) => s.fiveSets.won,
      (s) => ({ value: String(s.fiveSets.won), detail: `${plural(s.fiveSets.won, 'gagné', 'gagnés')} sur ${s.fiveSets.played} ${plural(s.fiveSets.played, 'match', 'matchs')} en 5 sets` }),
      limit,
      (a, b) => a.fiveSets.played - b.fiveSets.played,
    ),
    board(
      'series',
      'Plus longue série',
      'Victoires de suite',
      stats.filter((s) => s.longestWinRun >= 2),
      (s) => s.longestWinRun,
      (s) => ({
        value: String(s.longestWinRun),
        detail: plural(s.longestWinRun, 'victoire de suite', 'victoires de suite'),
        ongoing: s.currentRun?.outcome === 'V' && s.currentRun.length === s.longestWinRun,
      }),
      limit,
    ),
    board(
      'trois-zero',
      'Victoires 3-0',
      'Matchs gagnés sans perdre un set',
      stats.filter((s) => s.sweeps > 0),
      (s) => s.sweeps,
      (s) => ({ value: String(s.sweeps), detail: plural(s.sweeps, 'victoire 3-0', 'victoires 3-0') }),
      limit,
    ),
  ].filter((b) => b.leaders.length > 0);
}

export interface PoolFacts {
  pool: string;
  /** Matches with a result, forfeits included. */
  matches: number;
  forfeits: number;
  /** Shares of the matches played out (without forfeit) won 3-0 or 3-1, and played in five sets. */
  threeNil: number;
  threeOne: number;
  fiveSets: number;
  /** Share of the matches with a winner won by the home side. */
  homeWins: number;
  /** Points scored per set, both sides together. */
  pointsPerSet: number | null;
}

export interface LongSet {
  pool: string;
  match: Match;
  /** 1-based number of the set in the match. */
  set: number;
  score: [number, number];
}

function factsOf(pool: string, matches: Match[]): PoolFacts {
  const results = matches.filter(hasResult);
  const out = results.filter(playedOut);
  const decided = results.map((m) => outcomeFor(m, 'home') === 'V' ? 'home' : outcomeFor(m, 'away') === 'V' ? 'away' : null).filter((w) => w !== null);
  const sets = out.flatMap((m) => m.sets);
  const shareOf = (n: number, of: number): number => (of === 0 ? 0 : n / of);
  const lost = (m: Match): number => Math.min(...setScore(m));
  return {
    pool,
    matches: results.length,
    forfeits: results.length - out.length,
    threeNil: shareOf(out.filter((m) => lost(m) === 0).length, out.length),
    threeOne: shareOf(out.filter((m) => lost(m) === 1).length, out.length),
    fiveSets: shareOf(out.filter((m) => m.sets.length === 5).length, out.length),
    homeWins: shareOf(decided.filter((w) => w === 'home').length, decided.length),
    pointsPerSet: sets.length === 0 ? null : sets.reduce((sum, [h, a]) => sum + h + a, 0) / sets.length,
  };
}

/** Figures of a season: each pool, then all pools together (`pool` empty), and its longest sets. */
export function seasonFacts(pools: PoolData[], longSets = 3): { pools: PoolFacts[]; all: PoolFacts; longest: LongSet[] } {
  const sets: LongSet[] = pools.flatMap((pool) =>
    pool.matches.filter(playedOut).flatMap((match) => match.sets.map((score, i) => ({ pool: pool.pool, match, set: i + 1, score }))),
  );
  const total = (s: LongSet): number => s.score[0] + s.score[1];
  return {
    pools: pools.map((pool) => factsOf(pool.pool, pool.matches)),
    all: factsOf('', pools.flatMap((p) => p.matches)),
    longest: sets.sort((a, b) => total(b) - total(a) || a.match.date.localeCompare(b.match.date)).slice(0, longSets),
  };
}
