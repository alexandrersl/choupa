import type { Match, PoolData, SiteStandingRow } from './model.ts';

export interface StandingRow {
  rank: number;
  team: string;
  name: string;
  points: number;
  played: number;
  won: number;
  lost: number;
  setsWon: number;
  setsLost: number;
  pointsWon: number;
  pointsLost: number;
  /** Rank in the table sorted by average: points, then set difference, then point difference, all per match. */
  ratioRank: number;
}

const counts = (m: Match): boolean => m.status === 'validated' || m.status === 'played';

/**
 * Standings recomputed from the sets, with the rules of CLAUDE.md:
 * win 6 points, loss 1 point + 1 per set won, forfeit 0 point (the opponent gets the win and 6 points).
 * Sorted by points, then set difference, then point difference; the team name only breaks
 * ties that the source site does not document.
 */
export function computeStandings(data: PoolData): StandingRow[] {
  const rows = new Map(
    data.teams.map((team) => [
      team.id,
      { rank: 0, team: team.id, name: team.name, points: 0, played: 0, won: 0, lost: 0, setsWon: 0, setsLost: 0, pointsWon: 0, pointsLost: 0, ratioRank: 0 },
    ]),
  );

  for (const match of data.matches.filter(counts)) {
    const home = rows.get(match.home);
    const away = rows.get(match.away);
    if (!home || !away) {
      throw new Error(`Match ${match.id} : équipe absente de la liste des équipes`);
    }
    const homeSets = match.sets.filter(([h, a]) => h > a).length;
    const awaySets = match.sets.filter(([h, a]) => a > h).length;
    const homeWins = match.forfeit === null ? homeSets > awaySets : match.forfeit === 'away';

    const sides = [
      { row: home, sets: homeSets, conceded: awaySets, scored: sum(match.sets, 0), against: sum(match.sets, 1), wins: homeWins, forfeit: match.forfeit === 'home' },
      { row: away, sets: awaySets, conceded: homeSets, scored: sum(match.sets, 1), against: sum(match.sets, 0), wins: !homeWins, forfeit: match.forfeit === 'away' },
    ];
    for (const side of sides) {
      side.row.played += 1;
      side.row.won += side.wins ? 1 : 0;
      side.row.lost += side.wins ? 0 : 1;
      side.row.points += side.forfeit ? 0 : side.wins ? 6 : 1 + side.sets;
      side.row.setsWon += side.sets;
      side.row.setsLost += side.conceded;
      side.row.pointsWon += side.scored;
      side.row.pointsLost += side.against;
    }
  }

  const all = [...rows.values()];
  const byName = (a: StandingRow, b: StandingRow): number => a.name.localeCompare(b.name, 'fr');
  const perMatch = (value: number, played: number): number => (played === 0 ? 0 : value / played);

  [...all]
    .sort(
      (a, b) =>
        perMatch(b.points, b.played) - perMatch(a.points, a.played) ||
        perMatch(b.setsWon - b.setsLost, b.played) - perMatch(a.setsWon - a.setsLost, a.played) ||
        perMatch(b.pointsWon - b.pointsLost, b.played) - perMatch(a.pointsWon - a.pointsLost, a.played) ||
        byName(a, b),
    )
    .forEach((row, index) => {
      row.ratioRank = index + 1;
    });

  return all
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.setsWon - b.setsLost - (a.setsWon - a.setsLost) ||
        b.pointsWon - b.pointsLost - (a.pointsWon - a.pointsLost) ||
        byName(a, b),
    )
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

function sum(sets: [number, number][], side: 0 | 1): number {
  return sets.reduce((total, set) => total + set[side], 0);
}

const COMPARED = ['rank', 'points', 'played', 'won', 'lost', 'setsWon', 'setsLost', 'pointsWon', 'pointsLost', 'ratioRank'] as const;

/** Differences between our standings and the site's, one readable line each. Empty when identical. */
export function compareWithSite(computed: StandingRow[], site: SiteStandingRow[]): string[] {
  const differences: string[] = [];
  const siteByName = new Map(site.map((row) => [row.name, row]));
  for (const row of computed) {
    const theirs = siteByName.get(row.name);
    if (!theirs) {
      differences.push(`${row.name} : absente du classement du site`);
      continue;
    }
    for (const field of COMPARED) {
      if (row[field] !== theirs[field]) {
        differences.push(`${row.name} : ${field} = ${row[field]} recalculé, ${theirs[field]} sur le site`);
      }
    }
  }
  for (const theirs of site) {
    if (!computed.some((row) => row.name === theirs.name)) {
      differences.push(`${theirs.name} : présente sur le site, absente de nos équipes`);
    }
  }
  return differences;
}
